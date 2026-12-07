/**
 * A JSON Schema object describing a tool's arguments, typed structurally so a TypeBox schema
 * satisfies it without the domain contract depending on TypeBox.
 */
export interface ToolParameters {
  type: 'object'
  properties: Record<string, unknown>
  required?: string[]
  additionalProperties?: boolean
}

/**
 * Domain code an investigation calls to read evidence or record a draft for a person to confirm.
 *
 * `id` is kebab-case and names the file `src/tools/<id>.ts`. A tool never changes a case and
 * never makes a decision: `mode` is `read` for tools that only read and `draft` for tools that
 * record a draft (idempotently) for a person to confirm. `Args` is the shape `parameters`
 * describes; `Scope` is what the investigation passes alongside, such as the case id and revision.
 * A thrown error is reported to the investigation as a failed call.
 */
export interface ToolDefinition<Args = unknown, Scope = unknown> {
  id: string
  /** Shown to the investigating model; state what the tool returns and its limits. */
  description: string
  mode: 'read' | 'draft'
  parameters: ToolParameters
  execute(args: Args, scope: Scope): unknown
}

/**
 * Declares a tool. A typed identity function that fixes `Args` and `Scope` for `execute`.
 *
 * @example
 * export const readClaimNotes = defineTool({
 *   id: 'read-claim-notes',
 *   description: 'Reads the notes of the current claim',
 *   mode: 'read',
 *   parameters: { type: 'object', properties: {}, additionalProperties: false },
 *   execute: (_args: Record<string, never>, scope: { caseId: string }) => ({ caseId: scope.caseId }),
 * })
 */
export function defineTool<Args, Scope>(
  definition: ToolDefinition<Args, Scope>,
): ToolDefinition<Args, Scope> {
  return definition
}
