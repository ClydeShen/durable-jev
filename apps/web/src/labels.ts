import type { DomainView, EvaluationKind, Role } from '@durable-jev/agent-api'
import { evidenceLabelOf, toastOf as sharedToastOf } from '@durable-jev/agent-client'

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
  evidenceLabels: DomainView['evidenceLabels']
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
  evidenceLabels: {},
}

export function loadDomainWords(view: DomainView) {
  Object.assign(roleLabels, view.roleLabels)
  Object.assign(domainWords, { ...view, caseName: view.caseName.singular })
}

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
  sharedToastOf(domainWords.eventTexts, type, fallback)

const judgeNames: Record<string, string> = {
  jev: 'Jev',
  llm: 'LLM',
  scripted: 'Scripted',
}

export const judgeLabel = (judge: string | undefined, fallback = 'Default judge'): string =>
  (judge && judgeNames[judge]) || fallback

/** What a rule of each kind does, in words for the audience. */
export const kindExplanations: Record<EvaluationKind, string> = {
  expression: 'decided automatically by a formula',
  code: 'decided by a piece of code',
  lookupTable: 'decided by looking up a lookup table',
  judgement: 'decided by a judge after reading the text',
  humanGate: 'needs a person to approve or act',
  combinator: "combines other rules' results",
}

/** A field a human task asks for, as the person filling it in reads it: the domain's label, else its name. */
export const evidenceLabel = (field: string): string =>
  evidenceLabelOf(domainWords.evidenceLabels, field)
