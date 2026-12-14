import type { CheckStatus, DomainView, EvaluationKind, Role } from '@durable-jev/agent-api'

export const checkStatusLabels: Record<CheckStatus, string> = {
  PASS: 'Passed',
  FAIL: 'Failed',
  UNKNOWN: 'Unknown',
  NOT_APPLICABLE: 'Not applicable',
  ERROR: 'Error',
  BLOCKED_DEPENDENCY: 'Blocked',
  WAITING_HUMAN: 'Pending action',
  INVALIDATED: 'Invalidated',
}

export const kindLabels: Record<EvaluationKind, string> = {
  expression: 'Expression',
  code: 'Code',
  lookupTable: 'Lookup table',
  judgement: 'Judgement',
  humanGate: 'Human',
  combinator: 'Combined',
}

const severity: CheckStatus[] = [
  'ERROR',
  'FAIL',
  'WAITING_HUMAN',
  'BLOCKED_DEPENDENCY',
  'UNKNOWN',
  'INVALIDATED',
  'PASS',
  'NOT_APPLICABLE',
]

export function rolesOf(view: Pick<DomainView, 'roleLabels'>): Role[] {
  return Object.keys(view.roleLabels)
}

export function mostSevere(statuses: readonly CheckStatus[]): CheckStatus | undefined {
  return severity.find((status) => statuses.includes(status))
}

export function countOf(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? '' : 's'}`
}

export function moneyOf(cents: number, currency = 'NZD'): string {
  return new Intl.NumberFormat('en-NZ', {
    style: 'currency',
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(cents / 100)
}

export function evidenceLabelOf(
  evidenceLabels: Readonly<Record<string, string>> | undefined,
  field: string,
): string {
  return evidenceLabels?.[field] ?? field
}

export function toastOf(
  eventTexts: DomainView['eventTexts'] | undefined,
  type: string,
  fallback: string,
): string {
  return eventTexts?.[type]?.toast ?? fallback
}

export const defaultRefusalMessages: Readonly<Record<string, string>> = {
  STALE_TARGET:
    'The case changed, so this task no longer applies. Your tasks are refreshed; work on the new one.',
  MISSING_EVIDENCE: 'Some required evidence is missing. Fill in every field, then submit.',
  UNAUTHORIZED: 'This role cannot work on this task. Switch to the role the task asks for.',
  EXPIRED: 'This task has expired. The agent will open a new one.',
  NOT_OPEN: 'This task has already been handled.',
  NOT_FOUND: 'This task no longer exists; a newer task may have replaced it.',
  STEP_NOT_ACTIVE: 'Approvals go in order, and an earlier step is not approved yet.',
  SAME_ACTOR: 'One person cannot approve two steps of the same chain. Ask another approver.',
  WRONG_TASK_TYPE:
    'This task is not handled that way: approve or reject an approval; complete a field operation with its evidence.',
  AGENT_UNAVAILABLE: 'The agent that owns this rule is unavailable. Try again shortly.',
  CHANGED: 'The case changed before you confirmed. Check the latest results, then confirm again.',
  NOT_READY:
    'Some rules have not passed or still wait for a person, so it cannot be completed yet.',
}

export function refusalTextOf(
  reason: string,
  domainRefusalTexts?: Readonly<Record<string, string>>,
): string | undefined {
  return domainRefusalTexts?.[reason] ?? defaultRefusalMessages[reason]
}
