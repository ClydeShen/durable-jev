import type { CheckStatus, DomainView, EvaluationKind, Role } from '@durable-jev/agent-api'

/** The domain's role words; filled once when the console loads the domain. */
export const roleLabels: Record<Role, string> = {}

export interface DomainWords {
  caseName: string
  scopes: DomainView['scopes']
  changeLabels: DomainView['changeLabels']
  refusalTexts: DomainView['refusalTexts']
  eventTexts: DomainView['eventTexts']
  checkNotes: DomainView['checkNotes']
  operators: DomainView['operators']
  fieldLabels: DomainView['fieldLabels']
}

/** The domain's other words; filled once when the console loads the domain. */
export const domainWords: DomainWords = {
  caseName: 'case',
  scopes: {},
  changeLabels: {},
  refusalTexts: {},
  eventTexts: {},
  checkNotes: {},
  operators: { byRole: {}, initialRole: '' },
  fieldLabels: {},
}

export function loadDomainWords(view: DomainView) {
  Object.assign(roleLabels, view.roleLabels)
  Object.assign(domainWords, { ...view, caseName: view.caseName.singular })
}

/** The domain's roles, in the order it declares them. */
export const rolesOf = (view: Pick<DomainView, 'roleLabels'>): Role[] =>
  Object.keys(view.roleLabels)

/** A role's hue index in the console's palette: its place among the domain's roles. */
export const hueOf = (role: Role): number => Object.keys(roleLabels).indexOf(role)

export const demoOperator = (role: Role): string | undefined => domainWords.operators.byRole[role]

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

/** A scope as a person names it: "item X1", "whole order"; `Item X1` when capitalised. */
export function scopeName(scope: unknown, capitalised = false): string {
  const value = (
    typeof scope === 'string'
      ? { kind: scope.split(':')[0], id: scope.split(':')[1] }
      : (scope ?? {})
  ) as Record<string, unknown>
  const words = domainWords.scopes[String(value.kind)]
  const name = words
    ? `${words.name} ${String(value[words.idPath] ?? value.id ?? '')}`
    : `whole ${domainWords.caseName}`
  return capitalised ? capital(name) : name
}

/** How often a rule of this scope kind is checked, after "Checked". */
export const scopeRuleText = (kind: string): string =>
  `checked once ${domainWords.scopes[kind]?.rule ?? `for the whole ${domainWords.caseName}`}`

/** The noun for one instance of a scope kind. */
export const scopeNoun = (kind: string): string => domainWords.scopes[kind]?.name ?? kind

/** An event's sentence of the domain: `{path}` is replaced by that path of the payload. */
export function eventSentence(
  type: string,
  payload: Record<string, unknown>,
  kind: 'short' | 'narration' = 'short',
): string | undefined {
  const text = domainWords.eventTexts[type]
  const template = text && (kind === 'narration' ? (text.narration ?? text.short) : text.short)
  return template?.replace(/\{([^}]+)\}/g, (_match, path: string) =>
    String(
      path
        .split('.')
        .reduce<unknown>(
          (value, key) => (value as Record<string, unknown> | undefined)?.[key],
          payload,
        ) ?? '',
    ),
  )
}

/** The message after an action: the domain's toast for the event, else the console's own. */
export const toastOf = (type: string, fallback: string): string =>
  domainWords.eventTexts[type]?.toast ?? fallback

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

export function mostSevere(statuses: readonly CheckStatus[]): CheckStatus | undefined {
  return severity.find((status) => statuses.includes(status))
}

/** What a rule of each kind does, in words for the audience. */
export const kindExplanations: Record<EvaluationKind, string> = {
  expression: 'decided automatically by a formula',
  code: 'decided by a piece of code',
  lookupTable: 'decided by looking up a lookup table',
  judgement: 'decided by Jev after reading the text',
  humanGate: 'needs a person to approve or act',
  combinator: "combines other rules' results",
}

/** Field names a human task asks for, as the person filling them in reads them. */
export const evidenceLabels: Record<string, string> = {
  loadScanId: 'Load scan ID',
  sealNumber: 'Seal number',
  deliveryNoteRef: 'Delivery note number',
  recipientName: "Recipient's name",
  newPackagingId: 'New packaging ID',
  photoRef: 'Photo reference',
  retestDeciCelsius: 'Retest temperature (0.1 °C)',
}

/** Why an action was refused, said so the presenter knows what to do next. */
const refusalMessages: Record<string, string> = {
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

/** A count with its noun, singular or plural: "1 item", "2 items". */
export const countOf = (count: number, noun: string) => `${count} ${noun}${count === 1 ? '' : 's'}`

/**
 * An amount in hundredths of its currency, written as a New Zealander reads it: "$1,850" for NZD,
 * "US$1,850" for USD. Policy thresholds and prices are in NZD, the base currency;
 * a quote is in its customer's invoice currency.
 */
export const moneyOf = (cents: number, currency = 'NZD') =>
  new Intl.NumberFormat('en-NZ', {
    style: 'currency',
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(cents / 100)

/** Why an action was refused: the domain's own text first, else the console's. */
export const refusalText = (reason: string): string | undefined =>
  domainWords.refusalTexts[reason] ?? refusalMessages[reason]
