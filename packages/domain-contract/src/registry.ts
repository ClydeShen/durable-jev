import {
  type CheckStatus,
  checkStatusSchema,
  type EvaluationKind,
  evaluationKindSchema,
} from '@durable-jev/contracts'

/**
 * Every evaluation kind a rule can have; each rule has exactly one. Declared once in
 * `@durable-jev/contracts`; the API snapshot, the guide's coverage check and the tool
 * descriptions given to investigations derive from this list.
 *
 * @example
 * evaluationKinds.includes('code') // true: a rule of this kind runs a domain evaluator
 */
export const evaluationKinds: readonly EvaluationKind[] = evaluationKindSchema.options

/**
 * Every status a rule's result can have. `PASS`, `FAIL`, `NOT_APPLICABLE` and `ERROR` are final;
 * `UNKNOWN`, `BLOCKED_DEPENDENCY`, `WAITING_HUMAN` and `INVALIDATED` are pending.
 */
export const ruleStatuses: readonly CheckStatus[] = checkStatusSchema.options

/**
 * The places a domain extends the rule core, each with a one-line description. This is the
 * single declaration the guide's coverage check and investigation tool descriptions derive from;
 * a domain supplies every one of them through {@link defineDomain}.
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
  agents: 'Durable rule services that each own part of the rules and the human tasks they raise',
  roles: 'The roles of the people who decide human gates, declared in the rule vocabulary',
  cases: 'Case files in the materials, one per case, with the answers a scripted judge replays',
  presentation: 'Data the console renders generically: case names, field labels, entry form',
} as const

/** The id of one extension point: a key of {@link extensionPoints}. */
export type ExtensionPointId = keyof typeof extensionPoints
