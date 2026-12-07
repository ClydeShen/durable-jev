import type { z } from 'zod'
import type { JsonMergePatch, ToolCallContext } from './define-tool.js'

/** The id of the tool the core supplies to submit an investigation's result. */
export const investigationResultToolId = 'submit-investigation-result'

/**
 * What an investigation submits through the core's result tool: a `proposal` that matches the
 * investigation's `proposal` schema, or an escalation to a person. Only a person confirms a proposal.
 */
export type InvestigationResult<Proposal = unknown> =
  | { decision: 'propose'; proposal: Proposal; rationale: string }
  | { decision: 'escalate'; rationale: string }

/** One tool result the conversation has so far. */
export interface ObservedToolResult {
  tool: string
  result: unknown
}

/** The next step of a scripted model: a tool call, or the final answer that ends the run. */
export type ScriptedStep = { call: string; args: Record<string, unknown> } | { answer: string }

/**
 * Stands in for the model during development: given the tool results so far, returns the next
 * step. Call the core's result tool by {@link investigationResultToolId} with an
 * {@link InvestigationResult}. A live model never uses it.
 */
export type ScriptedInvestigator = (results: readonly ObservedToolResult[]) => ScriptedStep

/**
 * What the console shows when the investigation calls the core's result tool: one sentence for a
 * proposal, with `{field}` placeholders over top-level fields of the proposal, and one for an
 * escalation. A model never sees it.
 *
 * @example
 * { propose: 'The helper submits its finding: reroute to {offerId}', escalate: 'The helper hands the case to a person' }
 */
export interface InvestigationActivity {
  propose: string
  escalate: string
}

/**
 * The answer of `accepts`. A refusal reaches the model as a failed submission and the
 * investigation stays running. `details` are what a person reviews beside the proposal, such as
 * rule pre-check results; the core records them with it.
 */
export type ProposalAcceptance =
  | { ok: true; details?: Record<string, unknown> }
  | { ok: false; reason: string }

/** What `revisionOf` knows besides the case and the proposal. */
export interface RevisionContext<Incident = unknown> {
  incident: Incident
  materialsDirectory: string
}

/**
 * A question an agent investigates when something goes wrong with a case, answered by a
 * proposal a person confirms or rejects. The core owns the lifecycle (start, propose or
 * escalate, confirm or reject, refuse a stale proposal, apply the revision) and supplies the
 * result tool; a domain declares only what is specific to its industry.
 *
 * `id` is kebab-case and names the file `src/investigations/<id>.ts`. `owner` is a declared
 * agent; every id in `tools` is a declared tool; `deciderRole` is a declared role.
 */
export interface InvestigationDefinition<Case = unknown, Incident = unknown, Proposal = unknown> {
  id: string
  owner: string
  description: string
  /** The system text that tells the model its role and how to decide. */
  instructions: string
  /** The request the model answers, such as "Find a replacement for the failed leg". */
  task: string
  /** Ids of the tools the investigation may call. */
  tools: string[]
  /** What starts an investigation, such as the failed leg. */
  incident: z.ZodType<Incident>
  /** What a proposal contains. */
  proposal: z.ZodType<Proposal>
  /** The console sentences for the core's result tool. */
  activity: InvestigationActivity
  /**
   * Checks a proposal before the core records it, with the same capabilities a tool call has
   * (including `trial`). Omit it to accept every proposal that matches the `proposal` schema.
   */
  accepts?(
    proposal: Proposal,
    call: ToolCallContext<Case>,
    context: { materialsDirectory: string },
  ): ProposalAcceptance | Promise<ProposalAcceptance>
  /** The role of the person who confirms or rejects a proposal. */
  deciderRole: string
  /** Turns a confirmed proposal into the revision of the case; must be pure. */
  revisionOf(caseData: Case, proposal: Proposal, context: RevisionContext<Incident>): JsonMergePatch
  scripted?: ScriptedInvestigator
}

/**
 * Declares an investigation. A typed identity function that infers `Incident` and `Proposal` from the schemas.
 *
 * @example
 * export const refundReview = defineInvestigation({ id: 'refund-review', owner: 'review', ...rest })
 */
export function defineInvestigation<Case, Incident, Proposal>(
  definition: InvestigationDefinition<Case, Incident, Proposal>,
): InvestigationDefinition<Case, Incident, Proposal> {
  return definition
}
