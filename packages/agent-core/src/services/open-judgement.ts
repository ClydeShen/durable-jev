import type { JudgeState, OpenJudgement } from '@durable-jev/model-providers'
import type { HumanGate, JudgementRule, RuleOutcome } from '@durable-jev/rule-engine'

type WhenUncertain = NonNullable<JudgementRule['whenUncertain']>

const openStatuses: readonly string[] = ['PASS', 'FAIL', 'UNCERTAIN']

export function isProbability(value: number): boolean {
  return Number.isFinite(value) && value >= 0 && value <= 1
}

export function isValidOpenJudgement(judgement: OpenJudgement, state: JudgeState): boolean {
  return (
    openStatuses.includes(judgement.status) &&
    typeof judgement.rationale === 'string' &&
    judgement.rationale.trim().length > 0 &&
    typeof judgement.confidence === 'number' &&
    isProbability(judgement.confidence) &&
    Array.isArray(judgement.citations) &&
    judgement.citations.every(
      (citation) =>
        typeof citation.evidence === 'string' && Object.hasOwn(state, citation.evidence),
    )
  )
}

export function isConfident(
  judgement: OpenJudgement,
  minimumConfidence: number,
): judgement is OpenJudgement & { status: 'PASS' | 'FAIL' } {
  return judgement.status !== 'UNCERTAIN' && judgement.confidence >= minimumConfidence
}

export function approvalGateFor(whenUncertain: WhenUncertain): HumanGate {
  return {
    taskType: 'APPROVAL',
    steps: [{ requiredRole: whenUncertain.requiredRole }],
    mode: 'sequential',
    distinctActors: false,
    evidenceRequirements: [],
    expiresAfterHours: whenUncertain.expiresAfterHours,
  }
}

export function observationOf(
  judgement: OpenJudgement,
  humanChainId?: string,
): Record<string, unknown> {
  const { status, rationale, citations, confidence } = judgement
  return { status, rationale, citations, confidence, ...(humanChainId ? { humanChainId } : {}) }
}

export function storedOpenJudgement(
  previous: RuleOutcome | undefined,
  state: JudgeState,
): OpenJudgement | undefined {
  const value = previous?.observedValue
  if (typeof value !== 'object' || value === null) return undefined
  const { humanChainId: _humanChainId, ...fields } = value as Record<string, unknown>
  const candidate = { kind: 'open', ...fields } as OpenJudgement
  return isValidOpenJudgement(candidate, state) ? candidate : undefined
}
