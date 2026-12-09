import { businessCaseSchema, declaredJudges, type JudgeName } from '@durable-jev/contracts'
import type {
  Judge,
  JudgeAnswer,
  Judgement,
  JudgeQuestion,
  JudgeState,
  OpenJudgement,
} from '@durable-jev/model-providers'
import type { CaseFacts, RuleDefinition } from '@durable-jev/rule-engine'
import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { CaseStore } from '../adapters/case-store.js'
import { CaseRuntime } from './case-runtime.js'

const caseSchema = businessCaseSchema.extend({ note: z.string() })
type NoteCase = z.infer<typeof caseSchema>

class CountingJudge implements Judge {
  readonly provider = 'llm'
  asked = 0

  constructor(
    private readonly judgement: Judgement,
    readonly capabilities = declaredJudges.llm,
  ) {}

  async ask(question: JudgeQuestion, _state: JudgeState): Promise<JudgeAnswer> {
    this.asked += 1
    return {
      questionId: question.questionId,
      promptVersion: question.promptVersion,
      provider: 'llm',
      modelId: 'test',
      inputHash: 'test',
      judgement: this.judgement,
      raw: null,
      usage: 'unknown',
      durationMs: 0,
    }
  }
}

const openRule = (judge?: JudgeName): RuleDefinition => ({
  ruleId: 'Q1',
  version: '1',
  title: 'Is the note acceptable',
  owner: 'order-coordination',
  scope: 'order',
  dependsOn: [],
  evaluation: { kind: 'judgement', ref: 'Q1' },
  judgement: {
    promptVersion: 'q1-v1',
    ...(judge ? { judge } : {}),
    question: { kind: 'open', text: 'Is the note acceptable?' },
    state: { note: 'note' },
    passWhen: { confidenceAtLeast: 0.8 },
    whenUncertain: { requiredRole: 'warehouseOperator', expiresAfterHours: 24 },
  },
  unknownPolicy: 'block',
  inputPaths: [],
  parameters: [],
  invalidationTriggers: ['cargo'],
})

const choiceRule: RuleDefinition = {
  ...openRule(),
  ruleId: 'Q2',
  evaluation: { kind: 'judgement', ref: 'Q2' },
  judgement: {
    promptVersion: 'q2-v1',
    question: { kind: 'choice', text: 'Which?', options: { a: 'A' } },
    state: { note: 'note' },
    passWhen: { choiceIn: ['a'] },
  },
}

const noteCase = (note: string, caseRevision = 1): NoteCase => ({
  caseId: 'NOTE-1',
  correlationId: 'corr',
  caseRevision,
  entityVersions: { cargo: caseRevision },
  note,
})

const factsOf = (data: NoteCase): CaseFacts => ({
  entityVersions: data.entityVersions,
  root: { scope: { kind: 'order' }, facts: {} },
  context: { note: data.note },
  collections: {},
})

const open = (overrides: Partial<OpenJudgement> = {}): OpenJudgement => ({
  kind: 'open',
  status: 'PASS',
  rationale: 'The note says so',
  citations: [{ evidence: 'note', quote: 'fine' }],
  confidence: 0.95,
  ...overrides,
})

interface Setup {
  rules: RuleDefinition[]
  judgeFor?: Judge
  judges?: Partial<Record<JudgeName, Judge>>
}

function runtimeWith(setup: Setup) {
  const store = CaseStore.open(':memory:', caseSchema.parse)
  const fallback = setup.judgeFor ?? new CountingJudge(open())
  const runtime = new CaseRuntime<NoteCase>({
    store,
    rulePack: {
      policyVersion: 'test',
      ruleSet: { ruleSetVersion: 't', rootScope: 'order', rules: setup.rules, mixingMatrix: [] },
      parameters: {},
      policy: { title: '', preamble: [], sections: [] },
      clauses: new Map(),
    },
    judgeFor: () => fallback,
    judges: Object.fromEntries(
      Object.entries(setup.judges ?? {}).map(([name, judge]) => [name, () => judge]),
    ),
    codeEvaluators: new Map(),
    factsOf,
    now: () => '2026-12-10T08:00:00.000Z',
  })
  return { runtime, store }
}

const outcomeOf = (view: { outcomes: { ruleId: string }[] }, ruleId: string) =>
  view.outcomes.find((outcome) => outcome.ruleId === ruleId) as
    | { status: string; error?: string; observedValue?: Record<string, unknown> }
    | undefined

describe('judge selection', () => {
  it('asks the named judge for a rule that names one and the default for the rest', async () => {
    const named = new CountingJudge(open())
    const fallback = new CountingJudge({ kind: 'choice', choice: 'a' }, declaredJudges.scripted)
    const { runtime } = runtimeWith({
      rules: [openRule('llm'), choiceRule],
      judgeFor: fallback,
      judges: { llm: named },
    })
    const view = await runtime.submit(noteCase('fine'))
    expect([named.asked, fallback.asked]).toEqual([1, 1])
    expect(outcomeOf(view, 'Q1')?.status).toBe('PASS')
    expect(outcomeOf(view, 'Q2')?.status).toBe('PASS')
  })

  it('records the answers of every judge used', async () => {
    const { runtime, store } = runtimeWith({
      rules: [openRule('llm'), choiceRule],
      judgeFor: new CountingJudge({ kind: 'choice', choice: 'a' }, declaredJudges.scripted),
      judges: { llm: new CountingJudge(open()) },
    })
    await runtime.submit(noteCase('fine'))
    const completed = store.pendingEvents().filter((event) => event.eventName === 'jev.completed')
    expect(completed.map((event) => (event.payload as { questionId: string }).questionId)).toEqual([
      'Q1',
      'Q2',
    ])
  })

  it('gives ERROR when the judge cannot answer the question kind', async () => {
    const { runtime } = runtimeWith({
      rules: [openRule()],
      judgeFor: new CountingJudge(open(), declaredJudges.jev),
    })
    const view = await runtime.submit(noteCase('fine'))
    expect(outcomeOf(view, 'Q1')).toMatchObject({ status: 'ERROR' })
    expect(outcomeOf(view, 'Q1')?.error).toContain('cannot answer open questions')
  })
})

describe('open questions', () => {
  const malformed: [string, Partial<OpenJudgement>][] = [
    ['an unknown status', { status: 'MAYBE' as OpenJudgement['status'] }],
    ['an empty rationale', { rationale: '  ' }],
    ['a confidence above 1', { confidence: 1.5 }],
    ['a confidence below 0', { confidence: -0.1 }],
    ['a citation to evidence the question was not given', { citations: [{ evidence: 'other' }] }],
  ]
  it.each(malformed)('gives ERROR for %s', async (_name, overrides) => {
    const { runtime } = runtimeWith({
      rules: [openRule()],
      judgeFor: new CountingJudge(open(overrides)),
    })
    expect(outcomeOf(await runtime.submit(noteCase('fine')), 'Q1')?.status).toBe('ERROR')
  })

  it.each(['PASS', 'FAIL'] as const)(
    'gives %s directly for a confident answer, with no task',
    async (status) => {
      const { runtime } = runtimeWith({
        rules: [openRule()],
        judgeFor: new CountingJudge(open({ status })),
      })
      const view = await runtime.submit(noteCase('fine'))
      expect(outcomeOf(view, 'Q1')).toMatchObject({
        status,
        observedValue: { status, rationale: 'The note says so', confidence: 0.95 },
      })
      expect(view.tasks).toEqual([])
    },
  )

  it('waits for the declared role when the answer is UNCERTAIN', async () => {
    const { runtime } = runtimeWith({
      rules: [openRule()],
      judgeFor: new CountingJudge(open({ status: 'UNCERTAIN' })),
    })
    const view = await runtime.submit(noteCase('fine'))
    expect(outcomeOf(view, 'Q1')?.status).toBe('WAITING_HUMAN')
    expect(view.tasks).toHaveLength(1)
    expect(view.tasks[0]).toMatchObject({
      ruleId: 'Q1',
      taskType: 'APPROVAL',
      status: 'OPEN',
      requiredRole: 'warehouseOperator',
      expiresAt: '2026-12-11T08:00:00.000Z',
    })
    expect(outcomeOf(view, 'Q1')?.observedValue?.humanChainId).toEqual(expect.any(String))
  })

  it('waits for a person when the confidence is below the threshold', async () => {
    const { runtime } = runtimeWith({
      rules: [openRule()],
      judgeFor: new CountingJudge(open({ confidence: 0.5 })),
    })
    const view = await runtime.submit(noteCase('fine'))
    expect(outcomeOf(view, 'Q1')?.status).toBe('WAITING_HUMAN')
    expect(view.tasks).toHaveLength(1)
  })

  const operator = { id: 'wen', role: 'warehouseOperator' } as const
  it.each([
    ['approve', 'PASS'],
    ['reject', 'FAIL'],
  ] as const)('%s gives %s without asking the judge again', async (type, status) => {
    const judge = new CountingJudge(open({ status: 'UNCERTAIN' }))
    const { runtime } = runtimeWith({ rules: [openRule()], judgeFor: judge })
    const [task] = (await runtime.submit(noteCase('fine'))).tasks
    const decision = await runtime.decide(task?.humanTaskId ?? '', { type, actor: operator })
    expect(decision.ok).toBe(true)
    expect(outcomeOf(runtime.view('NOTE-1'), 'Q1')?.status).toBe(status)
    expect(judge.asked).toBe(1)
  })

  it('does not ask the judge again while the inputs are unchanged', async () => {
    const judge = new CountingJudge(open({ status: 'UNCERTAIN' }))
    const { runtime } = runtimeWith({ rules: [openRule()], judgeFor: judge })
    await runtime.submit(noteCase('fine'))
    const again = await runtime.evaluate('NOTE-1')
    expect(judge.asked).toBe(1)
    expect(outcomeOf(again, 'Q1')?.status).toBe('WAITING_HUMAN')
    expect(again.tasks.filter((task) => task.status === 'OPEN')).toHaveLength(1)
  })

  it('cancels the task and asks the judge again when the inputs change', async () => {
    const judge = new CountingJudge(open({ status: 'UNCERTAIN' }))
    const { runtime } = runtimeWith({ rules: [openRule()], judgeFor: judge })
    const [first] = (await runtime.submit(noteCase('fine'))).tasks
    const view = await runtime.submit(noteCase('different', 2))
    expect(judge.asked).toBe(2)
    expect(view.tasks.find((task) => task.humanTaskId === first?.humanTaskId)?.status).not.toBe(
      'OPEN',
    )
    expect(view.tasks.filter((task) => task.status === 'OPEN')).toHaveLength(1)
  })
})
