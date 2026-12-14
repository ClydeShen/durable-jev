import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  createLocalAgents,
  type LocalAgents,
  offlineJudges,
  reviseCase,
} from '@durable-jev/agent-core'
import type { BusinessCase } from '@durable-jev/contracts'
import {
  type Judge,
  type JudgeAnswer,
  type Judgement,
  type JudgeQuestion,
  type JudgeState,
  ScriptedJudge,
  type ScriptedJudgement,
} from '@durable-jev/model-providers'
import judgement from '../judgement/domain.js'
import { type FaultScenario, outcomeOf } from './scenarios.js'

const reviewer = { id: 'rae', role: 'reviewer' }
const clerk = { id: 'cal', role: 'clerk' }

class CountingJudge implements Judge {
  readonly provider = 'scripted'
  readonly capabilities
  asked = 0
  private readonly inner: ScriptedJudge

  constructor(script: ScriptedJudgement[]) {
    this.inner = new ScriptedJudge(script)
    this.capabilities = this.inner.capabilities
  }

  ask(question: JudgeQuestion, state: JudgeState): Promise<JudgeAnswer> {
    this.asked += 1
    return this.inner.ask(question, state)
  }
}

function caseFile(caseId: string) {
  const path = join(judgement.materialsDirectory, 'cases', `${caseId}.json`)
  const { data, scriptedJudgements = [] } = judgement.cases.read(
    JSON.parse(readFileSync(path, 'utf8')),
  )
  return {
    data: data as unknown as BusinessCase,
    script: scriptedJudgements as ScriptedJudgement[],
  }
}

function answer(overrides: Record<string, unknown>): Judgement {
  return {
    kind: 'open',
    status: 'UNCERTAIN',
    rationale: 'The note is ambiguous.',
    citations: [{ evidence: 'note', quote: 'odd' }],
    confidence: 0.9,
    ...overrides,
  } as Judgement
}

class JudgementLab {
  readonly agents: LocalAgents
  private closed = false

  constructor(
    readonly judge: CountingJudge,
    dataDirectory: string,
  ) {
    const same = () => judge
    this.agents = createLocalAgents(judgement, {
      dataDirectory,
      judgeFor: same,
      judges: offlineJudges(same),
      now: () => '2026-12-14T08:00:00.000Z',
    })
  }

  close(): void {
    if (this.closed) return
    this.closed = true
    this.agents.close()
  }

  async observe(caseId: string) {
    const { outcomes, tasks } = await this.agents.view(caseId)
    const open = tasks.filter((task) => task.status === 'OPEN')
    return {
      status: outcomes.find((outcome) => outcome.ruleId === 'R01')?.status,
      tasks,
      open,
      openIds: open.map((task) => task.humanTaskId),
    }
  }
}

async function withLabs<T>(
  judge: CountingJudge,
  work: (open: () => JudgementLab) => Promise<T>,
): Promise<T> {
  const directory = mkdtempSync(join(tmpdir(), 'fault-judgement-'))
  const labs: JudgementLab[] = []
  try {
    return await work(() => {
      const lab = new JudgementLab(judge, directory)
      labs.push(lab)
      return lab
    })
  } finally {
    for (const lab of labs) lab.close()
    rmSync(directory, { recursive: true, force: true })
  }
}

const refusalOf = (result: { ok: boolean; reason?: string }) =>
  result.ok ? 'accepted' : `refused ${result.reason}`

async function settleAfterRestart(type: 'approve' | 'reject') {
  const { data, script } = caseFile('JDG-002')
  const judge = new CountingJudge(script)
  return withLabs(judge, async (open) => {
    const first = open()
    await first.agents.orchestrator.submit(data)
    const waiting = await first.observe(data.caseId)
    const completion = await first.agents.complete(data.caseId, clerk)
    const taskId = waiting.openIds[0] ?? ''
    const wrongRole = await first.agents.orchestrator.decide(taskId, { type, actor: clerk })
    const afterWrongRole = await first.observe(data.caseId)
    first.close()
    const second = open()
    const reopened = await second.observe(data.caseId)
    const decided = await second.agents.orchestrator.decide(taskId, { type, actor: reviewer })
    const settled = await second.observe(data.caseId)
    const expected = type === 'approve' ? 'PASS' : 'FAIL'
    const closing = await second.agents.complete(data.caseId, clerk)
    const held =
      waiting.status === 'WAITING_HUMAN' &&
      waiting.open.length === 1 &&
      waiting.open[0]?.requiredRole === 'reviewer' &&
      !completion.ok &&
      !wrongRole.ok &&
      afterWrongRole.status === 'WAITING_HUMAN' &&
      afterWrongRole.openIds.join() === waiting.openIds.join() &&
      reopened.status === 'WAITING_HUMAN' &&
      reopened.openIds.join() === waiting.openIds.join() &&
      decided.ok &&
      settled.status === expected &&
      judge.asked === 1 &&
      closing.ok === (type === 'approve')
    return {
      held,
      line: `${type}: R01 ${waiting.status} with ${waiting.open.length} open task for ${waiting.open[0]?.requiredRole}; completion ${refusalOf(completion)}; clerk decision ${refusalOf(wrongRole)}, still ${afterWrongRole.open.length} open; after restart ${reopened.open.length} open; reviewer ${type} ${refusalOf(decided)} gives R01 ${settled.status}; completion then ${refusalOf(closing)}; judge asked ${judge.asked}`,
    }
  })
}

async function malformedAnswer(overrides: Record<string, unknown>, without?: string) {
  const { data } = caseFile('JDG-002')
  const base = answer(overrides) as unknown as Record<string, unknown>
  if (without) delete base[without]
  const judge = new CountingJudge([{ questionId: 'R01', judgement: base as unknown as Judgement }])
  return withLabs(judge, async (open) => {
    const lab = open()
    await lab.agents.orchestrator.submit(data)
    const seen = await lab.observe(data.caseId)
    const completion = await lab.agents.complete(data.caseId, clerk)
    const refused = seen.status === 'ERROR' && seen.tasks.length === 0 && !completion.ok
    return {
      refused,
      line: `R01 ${seen.status}, ${seen.tasks.length} tasks, completion ${refusalOf(completion)}`,
    }
  })
}

const malformedVariants: [string, Record<string, unknown>, string?][] = [
  ['unknown status', { status: 'MAYBE' }],
  ['empty rationale', { rationale: '  ' }],
  ['confidence above 1', { confidence: 1.5 }],
  ['confidence below 0', { confidence: -0.1 }],
  ['no citations array', {}, 'citations'],
]

const revisedNote = 'The seal was replaced and is now unbroken.'

function noteRevision(caseData: BusinessCase, patch: Record<string, unknown>): BusinessCase {
  return reviseCase(judgement, caseData, {
    caseRevision: caseData.caseRevision + 1,
    ...patch,
  })
}

async function changedInputs() {
  const { data, script } = caseFile('JDG-002')
  const judge = new CountingJudge([
    {
      questionId: 'R01',
      stateIncludes: revisedNote,
      judgement: answer({ rationale: 'The replacement seal is unclear.' }),
    },
    ...script,
  ])
  return withLabs(judge, async (open) => {
    const lab = open()
    const { orchestrator } = lab.agents
    await orchestrator.submit(data)
    const waiting = await lab.observe(data.caseId)
    const oldTaskId = waiting.openIds[0] ?? ''
    const referenceOnly = noteRevision(data, {
      entityVersions: { reference: 2 },
      reference: 'reference-2',
    })
    await orchestrator.submit(referenceOnly)
    const afterReference = await lab.observe(data.caseId)
    const askedAfterReference = judge.asked
    await orchestrator.submit(
      noteRevision(referenceOnly, { entityVersions: { note: 2 }, note: revisedNote }),
    )
    const afterNote = await lab.observe(data.caseId)
    const oldTask = afterNote.tasks.find((task) => task.humanTaskId === oldTaskId)
    const stale = await orchestrator.decide(oldTaskId, { type: 'approve', actor: reviewer })
    const kept =
      afterReference.status === 'WAITING_HUMAN' &&
      askedAfterReference === 1 &&
      afterReference.openIds.join() === waiting.openIds.join()
    const renewed =
      oldTask?.status !== 'OPEN' &&
      !stale.ok &&
      judge.asked === 2 &&
      afterNote.status === 'WAITING_HUMAN' &&
      afterNote.open.length === 1 &&
      afterNote.openIds[0] !== oldTaskId
    return {
      held: kept && renewed,
      line: `a revision of the reference only: judge asked ${askedAfterReference}, R01 ${afterReference.status}, open tasks ${afterReference.openIds.join()}; a revision of the note: old task ${oldTask?.status}, deciding it ${refusalOf(stale)}, judge asked ${judge.asked}, ${afterNote.open.length} open task ${afterNote.openIds.join()} (was ${oldTaskId})`,
    }
  })
}

export const judgementScenarios: FaultScenario[] = [
  {
    id: 'F19',
    title:
      'An uncertain LLM answer waits for a person, across a restart, and the decision settles it',
    run: async () => {
      const results = [await settleAfterRestart('approve'), await settleAfterRestart('reject')]
      return outcomeOf(
        results.every((result) => result.held),
        results.map((result) => result.line).join('; '),
      )
    },
  },
  {
    id: 'F20',
    title: 'Malformed LLM output gives ERROR, opens no task and blocks completion',
    run: async () => {
      const results = await Promise.all(
        malformedVariants.map(async ([name, overrides, without]) => ({
          name,
          ...(await malformedAnswer(overrides, without)),
        })),
      )
      return outcomeOf(
        results.every((result) => result.refused),
        results.map((result) => `${result.name}: ${result.line}`).join('; '),
      )
    },
  },
  {
    id: 'F21',
    title: 'A citation to evidence the question was not given gives ERROR and blocks completion',
    run: async () => {
      const result = await malformedAnswer({ citations: [{ evidence: 'attachment' }] })
      return outcomeOf(
        result.refused,
        `citing "attachment" when only "note" was given: ${result.line}`,
      )
    },
  },
  {
    id: 'F22',
    title: 'Changed inputs cancel the waiting task and ask the judge again',
    run: async () => {
      const result = await changedInputs()
      return outcomeOf(result.held, result.line)
    },
  },
]
