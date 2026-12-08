import {
  type CheckStatus,
  checkStatusSchema,
  type EvaluationKind,
  evaluationKindSchema,
  type JudgeName,
  judgeNameSchema,
  type QuestionKind,
  questionKindSchema,
} from '@durable-jev/contracts'

/**
 * Every evaluation kind a rule can have; each rule has exactly one. Declared once in
 * `@durable-jev/contracts`; the API snapshot and the guide's coverage check derive from this
 * list.
 *
 * @example
 * evaluationKinds.includes('code') // true: a rule of this kind runs a domain evaluator
 */
export const evaluationKinds: readonly EvaluationKind[] = evaluationKindSchema.options

/**
 * Every judge a judgement rule can name in its `judge` field. Declared once in
 * `@durable-jev/contracts`, with the question kinds each one answers.
 *
 * @example
 * judgeNames.includes('llm') // true: the judge that answers open questions
 */
export const judgeNames: readonly JudgeName[] = judgeNameSchema.options

/**
 * Every kind of question a judgement rule can ask: `choice` and `noul` are answered by Jev,
 * `open` by an LLM judge.
 *
 * @example
 * questionKinds.includes('open') // true: the answer carries a rationale and citations
 */
export const questionKinds: readonly QuestionKind[] = questionKindSchema.options

/**
 * Every status a rule's result can have. `PASS`, `FAIL`, `NOT_APPLICABLE` and `ERROR` are final;
 * `UNKNOWN`, `BLOCKED_DEPENDENCY`, `WAITING_HUMAN` and `INVALIDATED` are pending.
 */
export const ruleStatuses: readonly CheckStatus[] = checkStatusSchema.options

/**
 * Every status a case has, whatever the domain. The core derives it from the rule results; a
 * domain labels each one in `presentation.statusLabels`.
 */
export const caseStatuses = [
  'SUBMITTED',
  'EVALUATING',
  'ON_HOLD',
  'AWAITING_HUMAN',
  'READY',
  'COMPLETED',
  'TECHNICAL_FAILURE',
] as const

/** One status of a case: an element of {@link caseStatuses}. */
export type CaseStatus = (typeof caseStatuses)[number]

/**
 * The places a domain extends the rule core, each with a one-line description. This is the
 * single declaration the API snapshot and the guide's coverage check derive from; a domain supplies every one of them through {@link defineDomain}.
 *
 * @example
 * Object.keys(extensionPoints) // ['rulePack', 'facts', 'evaluators', ...]
 */
export const extensionPoints = {
  rulePack: "The domain's rules and policy parameters, read from its materials",
  facts: "A case's typed business data that rules read, built from the case file",
  evaluators: 'Deterministic code that computes the result of rules of the code evaluation kind',
  tools:
    'Domain code an investigation calls to read evidence or record a draft; never changes a case',
  investigations:
    'Questions an agent investigates on a case, answered by a proposal a person confirms',
  completion: 'The gate rule that makes a case ready and the role that completes it',
  agents: 'Durable rule services that each own part of the rules and the human tasks they raise',
  roles: 'The roles of the people who decide human gates, declared in the rule vocabulary',
  cases: 'Case files in the materials, one per case, with the answers a scripted judge replays',
  presentation:
    'Data the console renders generically: case names, labels for fields, statuses and roles, entry form',
} as const

/** The id of one extension point: a key of {@link extensionPoints}. */
export type ExtensionPointId = keyof typeof extensionPoints
