import type { DomainView, HumanTask, RuleInfo, RuleOutcome } from '@durable-jev/agent-api'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { TimelineEntry } from './api'
import { EventDetail } from './components/EventDetail'
import { RuleDetail } from './components/RuleDetail'
import { DomainContext } from './domain-context'
import { kindExplanations, loadDomainWords } from './labels'
import { playbackSteps } from './playback'
import { eventLabel, fieldLabel, jevAnswer, summary } from './timeline-text'

interface MaterialCitation {
  evidence: string
  quote?: string
}

interface MaterialOpenJudgement {
  kind: 'open'
  status: 'PASS' | 'FAIL' | 'UNCERTAIN'
  rationale: string
  citations: MaterialCitation[]
  confidence: number
}

interface MaterialRule {
  ruleId: string
  title: string
  owner: string
  scope: string
  dependsOn: string[]
  evaluation: { kind: RuleInfo['kind']; ref: string }
  judgement?: RuleInfo['definition']['judgement']
  combiner?: RuleInfo['definition']['combiner']
  unknownPolicy: RuleInfo['definition']['unknownPolicy']
  parameters: string[]
  invalidationTriggers: string[]
}

interface MaterialCase {
  case: {
    caseId: string
    caseRevision: number
    entityVersions: Record<string, number>
  }
  scriptedJudgements: {
    questionId: string
    judgement: MaterialOpenJudgement
  }[]
}

const rawMaterials = import.meta.glob<string>(
  '../../../eval/runner/src/judgement/materials/{rules,policy-parameters}.json',
  { query: '?raw', import: 'default', eager: true },
)

const rawCases = import.meta.glob<string>(
  '../../../eval/runner/src/judgement/materials/cases/JDG-00{1,2,3}.json',
  { query: '?raw', import: 'default', eager: true },
)

function parseMaterial<T>(files: Record<string, string>, suffix: string): T {
  const entry = Object.entries(files).find(([path]) => path.endsWith(suffix))
  if (!entry) throw new Error(`missing material ${suffix}`)
  return JSON.parse(entry[1]) as T
}

const materialRules = parseMaterial<{ rules: MaterialRule[] }>(rawMaterials, 'rules.json')
const materialParameters = parseMaterial<{ parameters: Record<string, number> }>(
  rawMaterials,
  'policy-parameters.json',
)

const judgementRules: RuleInfo[] = materialRules.rules.map((rule) => ({
  ruleId: rule.ruleId,
  title: rule.title,
  owner: rule.owner,
  scope: rule.scope,
  dependsOn: rule.dependsOn,
  kind: rule.evaluation.kind,
  extension: false,
  definition: {
    ...(rule.judgement ? { judgement: rule.judgement } : {}),
    ...(rule.combiner ? { combiner: rule.combiner } : {}),
    unknownPolicy: rule.unknownPolicy,
    invalidationTriggers: rule.invalidationTriggers,
  },
  parameters: Object.fromEntries(
    rule.parameters.map((name) => [name, materialParameters.parameters[name]]),
  ),
}))

const judgementDomain = {
  domainId: 'judgement',
  coordinatorId: 'review',
  agentIds: ['review'],
  caseName: { singular: 'note', plural: 'notes' },
  fieldLabels: { note: 'Note' },
  summaryFields: ['note'],
  statusLabels: {
    SUBMITTED: 'Received',
    EVALUATING: 'Being checked',
    ON_HOLD: 'On hold',
    AWAITING_HUMAN: 'Waiting for a reviewer',
    READY: 'Ready to close',
    COMPLETED: 'Closed',
    TECHNICAL_FAILURE: 'Technical failure',
  },
  roleLabels: { reviewer: 'Reviewer', clerk: 'Clerk' },
  caseFacts: [],
  scopes: {},
  changeLabels: {},
  refusalTexts: {},
  eventTexts: {},
  checkNotes: {},
  operators: { byRole: {}, initialRole: 'reviewer' },
  evidenceLabels: {},
} as unknown as DomainView

function ruleById(ruleId: string): RuleInfo {
  const found = judgementRules.find((rule) => rule.ruleId === ruleId)
  if (!found) throw new Error(`missing rule ${ruleId}`)
  return found
}

function buildCaseEvaluation(caseId: string): {
  outcome: RuleOutcome
  tasks: HumanTask[]
} {
  const material = parseMaterial<MaterialCase>(rawCases, `${caseId}.json`)
  const scripted = material.scriptedJudgements[0]
  if (!scripted) throw new Error(`missing scripted judgement for ${caseId}`)
  const rule = ruleById(scripted.questionId)
  const minimum = Number(rule.parameters.minimumConfidence ?? 0)
  const { status, rationale, citations, confidence } = scripted.judgement
  const confident = status !== 'UNCERTAIN' && confidence >= minimum
  const humanChainId = confident ? undefined : `chain-${caseId}`
  const observedValue: Record<string, unknown> = {
    status,
    rationale,
    citations,
    confidence,
    ...(humanChainId ? { humanChainId } : {}),
  }
  const outcome: RuleOutcome = {
    ruleId: rule.ruleId,
    scope: { kind: 'submission' },
    status: confident ? status : 'WAITING_HUMAN',
    observedValue,
    blockedBy: [],
    inputFingerprint: `fp-${caseId}`,
  }
  const requiredRole = rule.definition.judgement?.whenUncertain?.requiredRole ?? 'reviewer'
  const tasks: HumanTask[] = humanChainId
    ? [
        {
          humanTaskId: `${humanChainId}#1`,
          caseId: material.case.caseId,
          ruleId: rule.ruleId,
          scope: { kind: 'submission' },
          taskType: 'APPROVAL',
          requiredRole,
          prerequisites: [],
          evidenceRequirements: [],
          target: {
            caseRevision: material.case.caseRevision,
            entityVersions: material.case.entityVersions,
            inputFingerprint: `fp-${caseId}`,
          },
          status: 'OPEN',
          createdAt: '2026-12-10T08:00:00.000Z',
          expiresAt: '2026-12-11T08:00:00.000Z',
          approvalChain: {
            chainId: humanChainId,
            mode: 'sequential',
            distinctActors: false,
            stepIndex: 0,
            stepCount: 1,
          },
        },
      ]
    : []
  return { outcome, tasks }
}

function renderRule(rule: RuleInfo, outcomes: RuleOutcome[], openTasks: HumanTask[]): string {
  loadDomainWords(judgementDomain)
  return renderToStaticMarkup(
    createElement(
      DomainContext.Provider,
      { value: judgementDomain },
      createElement(RuleDetail, {
        rule,
        rules: [rule],
        agentNames: { review: 'Review' },
        outcomes,
        openTasks,
        onOpenRule: () => undefined,
        onClose: () => undefined,
      }),
    ),
  )
}

describe('RuleDetail open judgement rendering', () => {
  const openRule = ruleById('R01')

  it('renders rationale, citations, confidence, and judge identity for JDG-001 PASS', () => {
    const { outcome, tasks } = buildCaseEvaluation('JDG-001')
    const html = renderRule(openRule, [outcome], tasks)
    expect(html).toContain('LLM')
    expect(html).toContain('0.95')
    expect(html).toContain('The note reports an unbroken seal.')
    expect(html).toContain('note')
    expect(html).toContain('unbroken')
    expect(html).not.toContain('Why waiting')
    expect(html).not.toContain('>Waits for<')
  })

  it('renders uncertain waiting reason and waiting role for JDG-002', () => {
    const { outcome, tasks } = buildCaseEvaluation('JDG-002')
    const html = renderRule(openRule, [outcome], tasks)
    expect(html).toContain('LLM')
    expect(html).toContain('UNCERTAIN')
    expect(html).toContain('Judge answered uncertain')
    expect(html).toContain('Reviewer')
    expect(html).toContain('0.9')
    expect(html).toContain('The note is ambiguous about the seal.')
    expect(html).toContain('note')
    expect(html).toContain('looked odd')
  })

  it('renders low-confidence waiting reason and threshold for JDG-003', () => {
    const { outcome, tasks } = buildCaseEvaluation('JDG-003')
    const html = renderRule(openRule, [outcome], tasks)
    expect(html).toContain('LLM')
    expect(html).toContain('0.5')
    expect(html).toContain('Confidence (0.5) below threshold (0.8)')
    expect(html).toContain('Reviewer')
    expect(html).toContain('Probably fine, but little is said.')
    expect(html).toContain('note')
  })

  it('treats confidence equal to threshold as confident PASS without waiting fields', () => {
    const boundaryOutcome: RuleOutcome = {
      ruleId: openRule.ruleId,
      scope: { kind: 'submission' },
      status: 'PASS',
      observedValue: {
        status: 'PASS',
        rationale: 'Confidence equals threshold.',
        citations: [{ evidence: 'note', quote: 'seal intact' }],
        confidence: 0.8,
      },
      blockedBy: [],
      inputFingerprint: 'fp-boundary',
    }
    const html = renderRule(openRule, [boundaryOutcome], [])
    expect(html).toContain('LLM')
    expect(html).toContain('0.8')
    expect(html).toContain('Confidence equals threshold.')
    expect(html).not.toContain('Why waiting')
    expect(html).not.toContain('>Waits for<')
  })

  it('keeps non-open rules rendering identically without open-judgement fields', () => {
    const noulRule: RuleInfo = {
      ruleId: 'N01',
      title: 'Description matches declaration',
      owner: 'review',
      scope: 'submission',
      dependsOn: [],
      kind: 'judgement',
      extension: false,
      definition: {
        judgement: {
          question: { kind: 'noul', text: 'The description matches the declaration.' },
          passWhen: { probabilityAtLeast: 'semanticMatchThreshold' },
        },
        unknownPolicy: 'block',
        invalidationTriggers: ['note'],
      },
      parameters: { semanticMatchThreshold: 0.7 },
    }
    const noulHtml = renderRule(
      noulRule,
      [
        {
          ruleId: 'N01',
          scope: { kind: 'submission' },
          status: 'PASS',
          observedValue: 0.92,
          blockedBy: [],
          inputFingerprint: 'fp-n01',
        },
      ],
      [],
    )
    expect(noulHtml).toContain('Default judge')
    expect(noulHtml).toContain('the judge&#x27;s confidence')
    expect(noulHtml).toContain('Observed value')
    expect(noulHtml).toContain('0.92')
    expect(noulHtml).not.toContain('Rationale')
    expect(noulHtml).not.toContain('Citations')

    const gateRule: RuleInfo = {
      ruleId: 'H01',
      title: 'Manual sign-off',
      owner: 'review',
      scope: 'submission',
      dependsOn: [],
      kind: 'humanGate',
      extension: false,
      definition: {
        humanGate: {
          taskType: 'APPROVAL',
          steps: [{ requiredRole: 'reviewer' }],
          mode: 'sequential',
          distinctActors: false,
          evidenceRequirements: [],
          expiresAfterHours: 24,
        },
        unknownPolicy: 'block',
        invalidationTriggers: ['note'],
      },
      parameters: {},
    }
    const gateHtml = renderRule(
      gateRule,
      [
        {
          ruleId: 'H01',
          scope: { kind: 'submission' },
          status: 'WAITING_HUMAN',
          observedValue: 'hidden-chain-id',
          blockedBy: [],
          inputFingerprint: 'fp-h01',
        },
      ],
      [
        {
          humanTaskId: 'hidden-chain-id#1',
          caseId: 'JDG-002',
          ruleId: 'H01',
          scope: { kind: 'submission' },
          taskType: 'APPROVAL',
          requiredRole: 'reviewer',
          prerequisites: [],
          evidenceRequirements: [],
          target: { caseRevision: 1, entityVersions: { note: 1 }, inputFingerprint: 'fp-h01' },
          status: 'OPEN',
          createdAt: '2026-12-10T08:00:00.000Z',
          expiresAt: '2026-12-11T08:00:00.000Z',
        },
      ],
    )
    expect(gateHtml).toContain('Waits for')
    expect(gateHtml).toContain('Reviewer')
    expect(gateHtml).not.toContain('hidden-chain-id')
    expect(gateHtml).not.toContain('Observed value')
    expect(gateHtml).not.toContain('Why waiting')
    expect(gateHtml).not.toContain('Rationale')
  })
})

describe('judgement labels and timeline formatting', () => {
  it('uses judge-neutral wording in labels and timeline helpers', () => {
    expect(kindExplanations.judgement).toBe('decided by a judge after reading the text')
    expect(eventLabel('jev.completed')).toBe('Judge answered')
    expect(fieldLabel('judgement')).toBe('Judgement')
    expect(
      jevAnswer({
        kind: 'open',
        status: 'PASS',
        rationale: 'Clear.',
        citations: [],
        confidence: 0.95,
      }),
    ).toBe('PASS (confidence 0.95)')
    expect(
      jevAnswer({
        kind: 'open',
        status: 'UNCERTAIN',
        rationale: 'Unclear.',
        citations: [],
        confidence: 0.9,
      }),
    ).toBe('UNCERTAIN (confidence 0.9)')
  })

  it('formats playback and event details using payload.provider', () => {
    loadDomainWords(judgementDomain)
    const titles = new Map([['R01', 'Note is acceptable']])
    const entry = (provider: string | undefined): TimelineEntry => ({
      eventId: `evt-${provider ?? 'none'}`,
      agentId: 'review',
      eventName: 'jev.completed',
      payload: {
        questionId: 'R01',
        ...(provider ? { provider } : {}),
        judgement: {
          kind: 'open',
          status: 'PASS',
          rationale: 'The note reports an unbroken seal.',
          citations: [{ evidence: 'note', quote: 'unbroken' }],
          confidence: 0.95,
        },
      },
      createdAt: '2026-12-10T08:00:00.000Z',
    })
    expect(playbackSteps([entry('llm')], -1, titles, 'review')[0]?.text).toBe(
      'LLM answered the question of R01',
    )
    expect(playbackSteps([entry('jev')], -1, titles, 'review')[0]?.text).toBe(
      'Jev answered the question of R01',
    )
    expect(playbackSteps([entry('scripted')], -1, titles, 'review')[0]?.text).toBe(
      'Scripted answered the question of R01',
    )
    expect(playbackSteps([entry(undefined)], -1, titles, 'review')[0]?.text).toBe(
      'Judge answered the question of R01',
    )
    expect(summary(entry('llm'), titles)).toBe(
      'R01 "Note is acceptable": PASS (confidence 0.95) (LLM)',
    )
    const detailHtml = renderToStaticMarkup(createElement(EventDetail, { entry: entry('llm') }))
    expect(detailHtml).toContain('Judgement')
    expect(detailHtml).toContain('PASS (confidence 0.95)')
    expect(detailHtml).toContain('The note reports an unbroken seal.')
  })
})
