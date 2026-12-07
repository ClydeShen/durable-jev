import type { Role } from '@durable-jev/contracts'
import type { CaseStatus, DomainCompletion } from '@durable-jev/domain-contract'
import type { CaseView } from './case-runtime.js'

export function caseStatusOf(
  view: CaseView,
  completion: Pick<DomainCompletion, 'gateRule'>,
): CaseStatus {
  if (view.record.completedAt) return 'COMPLETED'
  const gate = view.outcomes.find((outcome) => outcome.ruleId === completion.gateRule)
  switch (gate?.status) {
    case undefined:
      return 'EVALUATING'
    case 'PASS':
      return 'READY'
    case 'WAITING_HUMAN':
      return 'AWAITING_HUMAN'
    case 'ERROR':
      return 'TECHNICAL_FAILURE'
    default:
      return 'ON_HOLD'
  }
}

export function rolesWaitedOn(view: CaseView): Role[] {
  return [
    ...new Set(
      view.tasks.filter((task) => task.status === 'OPEN').map((task) => task.requiredRole),
    ),
  ]
}
