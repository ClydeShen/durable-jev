import type { Role } from '@durable-jev/contracts'
import type { DomainCompletion } from '@durable-jev/domain-contract'
import type { CaseStore } from '../adapters/case-store.js'
import type { CaseOrchestrator } from './orchestration.js'

export type CompletionResult =
  | { ok: true }
  | {
      ok: false
      reason: 'ROLE_NOT_ALLOWED' | 'ALREADY_COMPLETED' | 'CHANGED' | 'NOT_READY'
      message: string
    }

type Refusal = Extract<CompletionResult, { ok: false }>

function completionRefusal(
  store: CaseStore,
  caseId: string,
  gateRule: string,
  reviewedRevision: number | undefined,
): Refusal | undefined {
  const current = store.caseRecord(caseId)
  if (current?.completedAt) {
    return { ok: false, reason: 'ALREADY_COMPLETED', message: `${caseId} is already completed` }
  }
  if (current?.data.caseRevision !== reviewedRevision) {
    return {
      ok: false,
      reason: 'CHANGED',
      message: `${caseId} changed while confirming; review it again`,
    }
  }
  const gate = store.outcomes(caseId).find((outcome) => outcome.ruleId === gateRule)
  if (gate?.status !== 'PASS') {
    return {
      ok: false,
      reason: 'NOT_READY',
      message: `${gateRule} is ${gate?.status ?? 'not evaluated'}; blocked by ${gate?.blockedBy.join(', ') || 'nothing'}`,
    }
  }
  return undefined
}

export async function completeCase(
  orchestrator: CaseOrchestrator,
  store: CaseStore,
  completion: DomainCompletion,
  roleLabels: Readonly<Record<string, string>>,
  caseId: string,
  actor: { id: string; role: Role },
  now: () => string,
): Promise<CompletionResult> {
  if (actor.role !== completion.role) {
    return {
      ok: false,
      reason: 'ROLE_NOT_ALLOWED',
      message: `only the ${roleLabels[completion.role] ?? completion.role} completes a case`,
    }
  }
  const reviewedRevision = store.caseRecord(caseId)?.data.caseRevision
  await orchestrator.propagate(caseId)
  const refusal = store.transaction(() => {
    const blocked = completionRefusal(store, caseId, completion.gateRule, reviewedRevision)
    if (blocked) return blocked
    store.markCompleted(caseId, now())
    store.record({
      caseId,
      eventName: 'case.completed',
      payload: { caseRevision: reviewedRevision, confirmedBy: actor.id },
    })
    return undefined
  })
  return refusal ?? { ok: true }
}
