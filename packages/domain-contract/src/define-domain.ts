import type { CaseFacts } from '@durable-jev/rule-engine'
import type { EvaluatorDefinition } from './define-evaluator.js'
import type { InvestigationDefinition } from './define-investigation.js'
import type { JsonMergePatch, ToolDefinition } from './define-tool.js'
import type { Migration } from './migration.js'
import type { CaseStatus } from './registry.js'

/**
 * The business vocabulary rules are validated against, mirroring the rule engine's constraints.
 * The agent ids come from {@link DomainDefinition.agents}, not from here. A rule that uses a word
 * outside this vocabulary is reported by `validateDomain` with the valid values.
 *
 * @example
 * { rootScope: 'claim', scopes: ['claim', 'line'], roles: ['reviewer'], invalidationTriggers: ['amount'] }
 */
export interface DomainVocabulary {
  /** The scope of a whole case. Every rule's scope is one of `scopes`; rule packs need it too. */
  rootScope: string
  /** Every scope a rule can have, `rootScope` included. Camel case, such as `cargoItem`. */
  scopes: string[]
  /** Roles a human gate can require; camel case, such as `complianceReviewer`. */
  roles: string[]
  /** Entity names whose change invalidates a rule's result. */
  invalidationTriggers: string[]
  /** The scope and applicability dimension a classifier rule selects extension rules by. */
  classification?: { scope: string; dimension: string }
  /** Index keys an extension rule may declare in `applicability`. Unrestricted when omitted. */
  applicabilityDimensions?: string[]
  /** Categories a lookup-table rule's matrix may name. Unchecked when omitted. */
  lookupTableCategories?: string[]
  /** Which rules must declare applicability so they can be selected. None when omitted. */
  requiresApplicability?(ruleId: string): boolean
}

/**
 * One agent of the domain: a durable rule service that owns part of the rules. Rules name their
 * owner by `id`. The console shows `name`, `description` and `responsibilities` on the agent's
 * card.
 *
 * @example
 * { id: 'intake', name: 'Intake', description: 'Takes the claim', responsibilities: ['Checks the amount'] }
 */
export interface AgentDeclaration {
  /** Kebab-case, unique among the domain's agents and across the configured domains. */
  id: string
  name: string
  description: string
  /** What the agent does, one responsibility per entry. */
  responsibilities: string[]
  /** Ids of the tools this agent's investigations may call; each must be a declared tool. */
  tools?: string[]
  /** Migrations for tables only this agent uses; applied to its store. */
  migrations?: Migration[]
}

/**
 * Where a rule pack lives in the materials, as file names relative to `materialsDirectory`.
 * Defaults: `rules.json` and `policy-parameters.json`. The rules may use the materials' format
 * (`evaluator`, `semantic`, `decisionTable`) or the contract's; both are accepted.
 */
export interface RulePackFiles {
  rules?: string
  parameters?: string
}

/**
 * A scripted change the console offers on a case, such as a customer amending an order. The core
 * applies `patch` to the case data as a revision.
 *
 * @example
 * { label: 'Customer changes the amount', situation: 'The claimant revises', outcome: ['Rules re-run'], patch: { caseRevision: 2 } }
 */
export interface CaseRevisionScene {
  label: string
  /** What happened, as told to the audience. */
  situation: string
  /** What the rule core does about it, one sentence per entry. */
  outcome: string[]
  patch: JsonMergePatch
  /** The entities the change touches, shown on the console's button. */
  changes?: string[]
}

/**
 * A scripted incident the console offers on a case. The core starts an investigation for
 * `incident`, which must match the `incident` schema of the investigation named by
 * `investigation` (the domain's first investigation when omitted).
 *
 * @example
 * { label: 'Carrier cancels', situation: 'The carrier withdraws', outcome: ['An investigation starts'], incident: { legId: 'LEG-1' } }
 */
export interface CaseIncidentScene {
  label: string
  situation: string
  outcome: string[]
  incident: unknown
  investigation?: string
}

/** What `cases.read` returns for one case file. */
export interface CaseFileContent<Case> {
  data: Case
  /** The answers a scripted judge replays for this case. */
  scriptedJudgements?: unknown[]
  /** A sentence telling what the case demonstrates, shown in the console. */
  story?: string
  revisions?: CaseRevisionScene[]
  incidents?: CaseIncidentScene[]
}

/**
 * How a domain reads its case files. `idPrefix` fixes the file names: `<idPrefix>-<digits>.json`
 * in `directory` (default `cases`), for example `LOG-001.json`. `read` turns the parsed JSON of one
 * file into the case data, the answers a scripted judge replays and the console's story and
 * scripted changes; it may throw, and the error is reported with the file path. `identify` gives a
 * case entered in the console its own ids after the core has set `caseId` and `correlationId`.
 */
export interface CaseFiles<Case> {
  idPrefix: string
  directory?: string
  read(file: unknown): CaseFileContent<Case>
  /** Called with an entered case and its new case id; returns the case with any further own ids. */
  identify?(entered: Case, caseId: string): Case
}

/**
 * The directory of a domain's case files within its materials: `cases.directory`, or `cases`.
 *
 * @example
 * caseDirectoryOf({ idPrefix: 'CLM', read }) // 'cases'
 */
export function caseDirectoryOf(cases: Pick<CaseFiles<unknown>, 'directory'>): string {
  return cases.directory ?? 'cases'
}

/**
 * How a case is completed: the rule whose pass makes the case `READY`, and the role of the
 * person who completes it. The core owns the case status and the completion step.
 *
 * @example
 * { gateRule: 'R03', role: 'reviewer' }
 */
export interface DomainCompletion {
  /** A rule id of the rule pack. */
  gateRule: string
  /** A role of `vocabulary.roles`. */
  role: string
}

/**
 * Data the console renders generically; a domain ships no UI code. Every key of `summaryFields`
 * must be a key of `fieldLabels`; `statusLabels` covers every case status and `roleLabels` every
 * role of the vocabulary.
 *
 * @example
 * {
 *   caseName: { singular: 'claim', plural: 'claims' },
 *   fieldLabels: { 'claim.amountCents': 'Amount (cents)' },
 *   summaryFields: ['claim.amountCents'],
 *   statusLabels: { SUBMITTED: 'Received', ...rest },
 *   roleLabels: { reviewer: 'Claims reviewer' },
 * }
 */
export interface DomainPresentation {
  caseName: { singular: string; plural: string }
  /** Label per fact or case path, such as `order.customerId`. */
  fieldLabels: Record<string, string>
  /** Paths shown in a case's summary row, in order. */
  summaryFields: string[]
  /** The words a person sees for each case status. */
  statusLabels: Record<CaseStatus, string>
  /** The words a person sees for each role of `vocabulary.roles`. */
  roleLabels: Record<string, string>
  /** The form for entering a new case. The console offers none when omitted. */
  entryForm?: EntryForm
  /** Facts shown in a case's header: an array path shows its length as a count of `unit`. */
  caseFacts?: { label: string; path: string; unit?: string }[]
  /** The words of the completion action: its button, its next-step line and the done state. */
  completionAction?: { label: string; nextStep: string; doneLabel: string }
  /** How the console shows an investigation of the domain's first investigation definition. */
  investigation?: {
    /** The agent that investigates, as a person reads it. */
    agentLabel: string
    /** The sentence under the heading; `{path}` is replaced by that path of the incident. */
    lead: string
    confirmLabel: string
    /** The next-step line while a proposal awaits the decider role. */
    nextStep: string
    /** Proposal values to show, in order. `checks` lists rule results, `reasoning` is quoted. */
    proposalFields: {
      path: string
      label: string
      format?: 'text' | 'chip' | 'money' | 'time' | 'checks' | 'reasoning'
    }[]
    /** The words for each investigation status the domain shows; the key is the status. */
    statusLabels: Partial<Record<InvestigationStatusKey, string>>
  }
  /** Per scope kind of the rule pack: how a rule that runs once for each instance is named. */
  scopes?: Record<string, ScopeWords>
  /** Names for the entity versions a change can name, such as `route`. */
  changeLabels?: Record<string, string>
  /** Texts for refusal codes that need the domain's words; the console words the other codes. */
  refusalTexts?: Record<string, string>
  /** Sentences for domain events, by event type; see {@link EventText}. */
  eventTexts?: Record<string, EventText>
  /** Explanations of domain-specific rule checks, by check name. */
  checkNotes?: Record<string, string>
  /** The person who acts in each role in the demo, and the role the console starts as. */
  operators?: { byRole: Record<string, string>; initialRole: string }
  /** The words for the evidence fields a human task asks for, by field name. */
  evidenceLabels?: Record<string, string>
  /** The roles that may use the demo service controls (stop and restart an agent). */
  serviceControlRoles?: string[]
}

type InvestigationStatusKey =
  | 'RUNNING'
  | 'PROPOSED'
  | 'ESCALATED'
  | 'CONFIRMED'
  | 'REJECTED'
  | 'STALE'

/** How a scope kind reads: `{rule}` of a rule, `{name} {id}` of one instance. */
export interface ScopeWords {
  /** After "checked once", e.g. `for each item`. */
  rule: string
  /** The noun of one instance, lower case. */
  name: string
  /** The scope's field that identifies the instance. */
  idPath: string
}

/**
 * A sentence for an event: `{path}` is replaced by that path of the event payload. `short` is the
 * timeline line; `narration` the longer playback line (default: `short`).
 */
export interface EventText {
  short: string
  narration?: string
  /** The event's name in the timeline, and the message after the person's own action. */
  label?: string
  toast?: string
}

type Choice = { value: string; label: string; group?: string; note?: string }

/**
 * One input of the entry form, over `path` of the case data. Numbers are stored in base units:
 * the input shows `stored / scale` and writes `round(shown * scale)`.
 */
export type EntryInput = { path: string; label: string; required?: boolean; wide?: boolean } & (
  | {
      type: 'text'
      multiline?: boolean
      uppercase?: boolean
      pattern?: string
      maxLength?: number
    }
  | { type: 'number'; scale?: number; step?: number; min?: number; suffixPath?: string }
  | { type: 'time' }
  | {
      type: 'choice'
      choices: Choice[]
      /** Sibling path: only choices whose `group` equals its value are offered. */
      groupBy?: string
      /** Shown under the input with the selected choice's `note`. */
      noteLabel?: string
      /** The input's current value is listed before the other choices. */
      currentFirst?: boolean
    }
  | { type: 'tags'; choices: Choice[] }
  | { type: 'range'; toPath: string; scale?: number; step?: number }
)

export interface EntrySection {
  title: string
  hint?: string
  fields?: EntryInput[]
  /** One card of `fields` for each item of the array at `path`; items are edited, not added. */
  repeat?: {
    path: string
    idPath: string
    headline?: { fromPath: string; toPath: string }
    fields: EntryInput[]
  }
  /** A read-only list of the array at `path`. */
  list?: {
    path: string
    titlePath: string
    titleLabels?: Record<string, string>
    tagPath: string
    textPath: string
    empty: string
  }
}

/** One line of the entry summary: `count` totals an array, `route` lists its places. */
export interface EntrySummaryRow {
  label: string
  path: string
  format?: 'text' | 'time' | 'money' | 'count' | 'route'
  /** `money`: the path of the currency code. */
  currencyPath?: string
  /** `count`: the noun of one item and an optional sum over the items. */
  unit?: string
  total?: { path: string; scale: number; unit: string }
  /** `route`: the paths of each item's start and end. */
  fromPath?: string
  toPath?: string
}

export interface EntrySampleTag {
  path: string
  /** Display words per value; a value without one is not shown. */
  labels?: Record<string, string>
  /** An array path counted instead: shown with `unit` from this many items. */
  minCount?: number
  unit?: string
}

export interface EntryForm {
  /** Reference choices the form is built from; served unchanged with the form. */
  options?: object
  sections: EntrySection[]
  summary: EntrySummaryRow[]
  /** Tags on a sample card; a path through arrays collects every value. */
  sampleTags?: EntrySampleTag[]
}

/**
 * One domain's complete contribution to the rule core: the single source of its metadata. Write
 * it as `export default defineDomain({ ... })` in the domain's `src/index.ts`. Run
 * `validateDomain` to check it; every error names the contract type, the rule id and the valid
 * values.
 *
 * Fields by extension point (see `extensionPoints`): `rulePack` and `vocabulary` (rule pack,
 * roles), `caseSchema`, `cases` and `factsOf` (cases, facts), `agents`, `evaluators`, `tools`,
 * `investigations`, `completion` and `presentation`.
 */
export interface DomainDefinition<Case = unknown> {
  /** Kebab-case; equals the domain's folder name. The package is `@durable-jev/domain-<id>`. */
  id: string
  version: string
  name: string
  description: string
  /** Absolute path of the folder holding the policy, rule pack and cases. */
  materialsDirectory: string
  rulePack?: RulePackFiles
  vocabulary: DomainVocabulary
  /** Structural, so a zod schema satisfies it. `parse` throws on invalid case data. */
  caseSchema: { parse(input: unknown): Case }
  cases: CaseFiles<Case>
  /** Builds what rules can read about a case. Must not touch the database or the clock. */
  factsOf(data: Case, context: { materialsDirectory: string }): CaseFacts
  agents: AgentDeclaration[]
  evaluators: EvaluatorDefinition[]
  tools: ToolDefinition<NoInfer<Case>>[]
  investigations: InvestigationDefinition<NoInfer<Case>>[]
  completion: DomainCompletion
  presentation: DomainPresentation
}

/**
 * Declares a domain. A typed identity function: it returns its argument unchanged and exists so
 * TypeScript checks the whole definition against {@link DomainDefinition}, inferring `Case` from
 * `caseSchema`.
 *
 * @example
 * export default defineDomain({ id: 'insurance', ...rest })
 */
export function defineDomain<Case>(definition: DomainDefinition<Case>): DomainDefinition<Case> {
  return definition
}
