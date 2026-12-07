import type { DurableOnce, SqlDatabase } from './define-evaluator.js'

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
 * The function a tool's `create` returns. Declared as a method so a tool with concrete `Args`
 * and `Scope` fits in a list of `ToolDefinition` (method parameters are checked bivariantly).
 */
export type ToolFunction<Args, Scope> = { run(args: Args, scope: Scope): unknown }['run']

/**
 * What a tool gets when the system starts it: the database of its owning agent, the
 * durable-execution port for idempotent drafts, and the materials folder.
 */
export interface ToolContext {
  db: SqlDatabase
  durable: DurableOnce
  materialsDirectory: string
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
  /** Called once per agent start; the returned function is called once per tool call. */
  create(context: ToolContext): ToolFunction<Args, Scope>
}

/**
 * Declares a tool. A typed identity function that fixes `Args` and `Scope` for the function `create` returns.
 *
 * @example
 * export const readClaimNotes = defineTool({
 *   id: 'read-claim-notes',
 *   description: 'Reads the notes of the current claim',
 *   mode: 'read',
 *   parameters: { type: 'object', properties: {}, additionalProperties: false },
 *   create: () => (_args: Record<string, never>, scope: { caseId: string }) => ({ caseId: scope.caseId }),
 * })
 */
export function defineTool<Args, Scope>(
  definition: ToolDefinition<Args, Scope>,
): ToolDefinition<Args, Scope> {
  return definition
}
