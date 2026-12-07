/**
 * The published HTTP API of the agents and the coordinator, as the console uses it: JSON wire
 * shapes only, no runtime code and no dependency on the rule core or any domain. Everything a
 * domain contributes is opaque here (`object` or a type parameter); a client
 * narrows it from what the domain declares. All paths are relative to the coordinator's `/api`.
 */

/** The result of one rule on one scope. */
export type CheckStatus =
  | 'PASS'
  | 'FAIL'
  | 'UNKNOWN'
  | 'NOT_APPLICABLE'
  | 'ERROR'
  | 'BLOCKED_DEPENDENCY'
  | 'WAITING_HUMAN'
  | 'INVALIDATED'

/** How a rule gets its result. */
export type EvaluationKind =
  | 'expression'
  | 'code'
  | 'lookupTable'
  | 'judgement'
  | 'humanGate'
  | 'combinator'

/** A role a person acts in; the domain defines the names. */
export type Role = string

/** What a check ran on: `kind` names the scope, the other keys carry its entity identifiers. */
export type CheckScope = { kind: string; [identifier: string]: string }

/** One rule's result on one scope. */
export interface RuleOutcome {
  ruleId: string
  scope: CheckScope
  status: CheckStatus
  observedValue?: unknown
  blockedBy: string[]
  inputFingerprint: string
  reused?: boolean
  invalidatedBy?: string
  error?: string
  /** Set when rule selection filtered this extension rule out without evaluating it. */
  filtered?: true
}

/** A rule's condition tree, as the rule definition states it. */
export type RuleExpression =
  | { op: 'ref'; ruleId: string }
  | { op: 'feel'; expression: string }
  | ({ op: 'observed'; ruleId: string } & ({ equals: ValueTest } | { includes: ValueTest }))
  | { op: 'and'; of: RuleExpression[] }
  | { op: 'or'; of: RuleExpression[] }
  | { op: 'not'; of: RuleExpression }
  | { op: 'ifThen'; condition: RuleExpression; consequence: RuleExpression }
  | { op: 'allOf'; scope: string; of: RuleExpression }
  | { op: 'anyOf'; scope: string; of: RuleExpression }

/** A value a rule observes. */
type ValueTest = string | number | boolean

export type ApprovalMode = 'sequential' | 'parallel'

/** A person's step in a human gate. */
interface HumanGateStep {
  requiredRole: Role
  appliesWhen?: RuleExpression
}

/** The human gate a rule declares. */
export interface HumanGate {
  taskType: 'APPROVAL' | 'OPERATION'
  steps: HumanGateStep[]
  mode: ApprovalMode
  distinctActors: boolean
  evidenceRequirements: string[]
  expiresAfterHours: number
}

/** The question a judgement rule asks, and the answer that passes. */
export interface JudgementCheck {
  question:
    | { kind: 'choice'; text: string; options: Record<string, string> }
    | { kind: 'noul'; text: string }
  passWhen:
    | { choiceIn: string[] }
    | { probabilityAtLeast: number | string }
    | { probabilityAtMost: number | string }
    | { selectChoicesAtLeast: number | string }
}

/** How a rule is checked, as the rule definition states it. */
export interface RuleCheck {
  appliesWhen?: RuleExpression
  applicability?: Record<string, string[]>
  expression?: { passWhen: string; observe?: string }
  humanGate?: HumanGate
  combiner?: RuleExpression
  mixing?: { categories: string; qualifications: string }
  unknownPolicy: 'block' | 'escalateToHuman'
  invalidationTriggers: string[]
  judgement?: JudgementCheck
}

export type HumanTaskStatus =
  | 'OPEN'
  | 'APPROVED'
  | 'REJECTED'
  | 'COMPLETED'
  | 'EXPIRED'
  | 'CANCELLED'
  | 'SUPERSEDED'

/** A task a person must decide or perform before a rule has its result. */
export interface HumanTask {
  humanTaskId: string
  caseId: string
  ruleId: string
  scope: CheckScope
  taskType: 'APPROVAL' | 'OPERATION'
  requiredRole: Role
  prerequisites: string[]
  evidenceRequirements: string[]
  target: {
    caseRevision: number
    entityVersions: Record<string, number>
    inputFingerprint: string
  }
  status: HumanTaskStatus
  decision?: {
    outcome: 'APPROVED' | 'REJECTED'
    decidedByRole: Role
    decidedBy: string
    decidedAt: string
    comment?: string
  }
  actionEvidence?: {
    completedByRole: Role
    completedBy: string
    completedAt: string
    fields: Record<string, unknown>
    evidenceRefs: string[]
  }
  createdAt: string
  expiresAt: string
  supersededBy?: string
  approvalChain?: {
    chainId: string
    mode: ApprovalMode
    distinctActors: boolean
    stepIndex: number
    stepCount: number
  }
}

/** A person acting; sent as the `x-demo-role` and `x-demo-user` headers. */
export interface Actor {
  id: string
  role: Role
}

/**
 * A scripted demo action, told as a short scene: what happened, then how the rule core responds.
 */
interface DemoScene {
  label: string
  situation: string
  outcome: string[]
}

/** A case in the list. `status` is the domain's own case status. */
export interface CaseSummary<TStatus extends string = string> {
  caseId: string
  story: string
  status: TStatus
  caseRevision: number
  waitingOn: Role[]
  updatedAt: string
}

type InvestigationStatus = 'RUNNING' | 'PROPOSED' | 'ESCALATED' | 'CONFIRMED' | 'REJECTED' | 'STALE'

/**
 * An investigation of a case. The incident and the proposal are the domain's own shapes.
 */
export interface Investigation<TIncident = object, TProposal = object> {
  investigationId: string
  caseId: string
  caseRevision: number
  incident: TIncident
  status: InvestigationStatus
  proposal?: TProposal
  escalation?: string
  decidedBy?: { id: string; role: Role; at: string }
}

/**
 * A case with its rule outcomes, human tasks and scripted actions.
 * `caseData` is the domain's own case data.
 */
export interface CaseDetail<
  TStatus extends string = string,
  TCaseData = object,
  TInvestigation = Investigation,
> extends CaseSummary<TStatus> {
  caseData: TCaseData
  outcomes: RuleOutcome[]
  tasks: HumanTask[]
  revisions: (DemoScene & { index: number; changes: string[]; applied: boolean })[]
  incidents: (DemoScene & { index: number })[]
  investigations: TInvestigation[]
}

/** A rule as the console lists it. */
export interface RuleInfo {
  ruleId: string
  title: string
  owner: string
  scope: string
  dependsOn: string[]
  kind: EvaluationKind
  /** Selected per case by the domain's own dimensions. */
  extension: boolean
  /** The policy text that defines the rule. */
  clause?: { section: string; paragraphs: string[] }
  definition: RuleCheck
  /** The policy parameters the rule reads, with their values. */
  parameters: Record<string, string | number | boolean | undefined>
}

/** An agent's state, as `GET /agents` reports it. */
export interface AgentStatus {
  agentId: string
  available: boolean
  summary?: {
    /** The domain the agent belongs to. */
    domain: { id: string; version: string }
    rulePackVersion: string
    rulePacks: { policyVersion: string; ruleSetVersion: string }[]
    /** The evaluation kinds the agent's rules use. */
    evaluationKinds: EvaluationKind[]
    rulesByKind: Partial<Record<EvaluationKind, number>>
    cases: number
    openTasksByRole: Partial<Record<Role, number>>
  }
  card?: { name: string; description: string; url: string }
  /** What the agent does, for its card in the console. */
  responsibilities: string[]
  transport: 'native' | 'a2a'
  a2aTasks: number
}

/** The policy document the rules were authored from, as written. */
export interface PolicyText {
  version: string
  title: string
  preamble: string[]
  sections: { heading: string; level: 2 | 3; paragraphs: string[] }[]
}

/** The A2A Agent Card an agent publishes at /.well-known/agent-card.json (the parts shown). */
export interface A2aAgentCard {
  name: string
  description: string
  version: string
  supportedInterfaces: { url: string; protocolBinding: string; protocolVersion: string }[]
  capabilities: { streaming?: boolean; pushNotifications?: boolean }
  defaultInputModes: string[]
  defaultOutputModes: string[]
  skills: { id: string; name: string; description: string; tags: string[] }[]
}

/** One event of a case, as the agents emitted it. */
export interface TimelineEntry {
  eventId: string
  agentId: string
  eventName: string
  payload: Record<string, unknown>
  createdAt: string
}

/** The new-case form: sample entries to start from and the reference choices (domain-owned). */
export interface EntryForm<TEntry = object, TOptions = object> {
  samples: { sampleId: string; story: string; entry: TEntry }[]
  options: TOptions
}

/** How a proposal value is shown; `checks` lists rule results and `reasoning` is quoted. */
type ProposalFormat = 'text' | 'chip' | 'money' | 'time' | 'checks' | 'reasoning'

/** What the console renders of a domain: the words and the form, never code. */
export interface DomainView {
  domainId: string
  caseName: { singular: string; plural: string }
  fieldLabels: Record<string, string>
  summaryFields: string[]
  statusLabels: Record<string, string>
  roleLabels: Record<Role, string>
  entryForm?: ViewEntryForm
  caseFacts: { label: string; path: string; unit?: string }[]
  /** The completion: the role that confirms it and the words of its action. */
  completion?: { role: Role; label: string; nextStep: string; doneLabel: string }
  /** The investigation: who decides it and how its incident and proposal read. */
  investigation?: {
    deciderRole: Role
    agentLabel: string
    lead: string
    confirmLabel: string
    nextStep: string
    proposalFields: { path: string; label: string; format?: ProposalFormat }[]
    statusLabels: Partial<Record<InvestigationStatus, string>>
  }
  scopes: Record<string, { rule: string; name: string; idPath: string }>
  changeLabels: Record<string, string>
  refusalTexts: Record<string, string>
  eventTexts: Record<string, { short: string; narration?: string; label?: string; toast?: string }>
  checkNotes: Record<string, string>
  operators: { byRole: Record<Role, string>; initialRole: Role }
}

// jscpd:ignore-start
type ViewChoice = { value: string; label: string; group?: string; note?: string }

/** An input of the entry form; the shapes mirror the domain contract's `EntryInput`. */
export type ViewEntryInput = { path: string; label: string; required?: boolean; wide?: boolean } & (
  | {
      type: 'text'
      multiline?: boolean
      uppercase?: boolean
      pattern?: string
      maxLength?: number
    }
  | { type: 'number'; scale?: number; step?: number; min?: number; suffixPath?: string }
  | { type: 'time' }
  | { type: 'choice'; choices: ViewChoice[]; groupBy?: string; noteLabel?: string }
  | { type: 'tags'; choices: ViewChoice[] }
  | { type: 'range'; toPath: string; scale?: number; step?: number }
)

export interface ViewEntryForm {
  sections: {
    title: string
    hint?: string
    fields?: ViewEntryInput[]
    repeat?: {
      path: string
      idPath: string
      headline?: { fromPath: string; toPath: string }
      fields: ViewEntryInput[]
    }
    list?: {
      path: string
      titlePath: string
      titleLabels?: Record<string, string>
      tagPath: string
      textPath: string
      empty: string
    }
  }[]
  summary: {
    label: string
    path: string
    format?: 'text' | 'time' | 'money' | 'count' | 'route'
    currencyPath?: string
    unit?: string
    total?: { path: string; scale: number; unit: string }
    fromPath?: string
    toPath?: string
  }[]
  sampleTags?: { path: string; labels?: Record<string, string>; minCount?: number; unit?: string }[]
}
// jscpd:ignore-end

/** The body of `POST /orders`. */
export interface NewEntry<TEntry = object> {
  sampleId: string
  entry: TEntry
}

/** The body of `POST /tasks/:taskId/decision`. */
export type TaskDecision =
  | { type: 'approve' | 'reject'; comment?: string }
  | { type: 'complete'; fields: Record<string, string>; evidenceRefs: string[] }

/** A task decision the agent accepted. */
export interface TaskDecisionAccepted {
  ok: true
  [detail: string]: unknown
}

/** The body of every non-2xx response: `reason` is a stable code, `message` is for people. */
export interface ErrorBody {
  ok?: false
  reason?: string
  message?: string
  error?: string
}

/** An accepted incident report: the investigation it started. */
export type IncidentReported = Investigation

/**
 * Every endpoint, keyed by `"METHOD path"`: the response body each one returns on success.
 * Request bodies are named beside it where there is one.
 */
export interface Endpoints {
  /** `GET /cases`: every case in the list. */
  'GET /cases': CaseSummary[]
  /** `GET /cases/:caseId`: one case with its rule outcomes, tasks and scripted actions. */
  'GET /cases/:caseId': CaseDetail
  /** `GET /cases/:caseId/timeline`: the case's events, oldest first. */
  'GET /cases/:caseId/timeline': TimelineEntry[]
  /** `POST /cases/:caseId/revisions/:index`: applies a scripted revision. */
  'POST /cases/:caseId/revisions/:index': CaseSummary
  /** `POST /cases/:caseId/reset`: starts the case over from its first submission. */
  'POST /cases/:caseId/reset': CaseSummary
  /** `POST /cases/:caseId/dispatch`: dispatches a ready case; needs the actor headers. */
  'POST /cases/:caseId/dispatch': CaseSummary
  /** `POST /cases/:caseId/incidents/:index` (202): reports a scripted incident. */
  'POST /cases/:caseId/incidents/:index': IncidentReported
  /** `POST /investigations/:investigationId/decision` with `{ type: 'confirm' | 'reject' }`. */
  'POST /investigations/:investigationId/decision': CaseSummary
  /** `GET /domain`: what the console renders of the domain. */
  'GET /domain': DomainView
  /** `GET /order-form`: the new-case form. */
  'GET /order-form': EntryForm
  /** `POST /orders` (201) with a {@link NewEntry}: submits a new case. */
  'POST /orders': CaseSummary
  /** `GET /tasks?role=`: open human tasks, optionally for one role. */
  'GET /tasks': HumanTask[]
  /** `POST /tasks/:taskId/decision` with a {@link TaskDecision}. */
  'POST /tasks/:taskId/decision': TaskDecisionAccepted
  /** `GET /policy`: the policy text. */
  'GET /policy': PolicyText
  /** `GET /rules`: every rule with its definition. */
  'GET /rules': { ruleSetVersion: string; rules: RuleInfo[] }
  /** `GET /agents`: every agent's state. */
  'GET /agents': AgentStatus[]
  /** `GET /agents/:agentId/card`: the agent's A2A Agent Card. */
  'GET /agents/:agentId/card': A2aAgentCard
  /** `POST /demo/services/:name/:verb` with verb `crash` or `start` (demo mode only). */
  'POST /demo/services/:name/:verb': Record<string, unknown>
  /** `POST /demo/reset`: restores the demo cases. */
  'POST /demo/reset': { cases: number }
}
