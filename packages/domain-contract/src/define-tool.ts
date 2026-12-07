import type { RuleOutcome } from '@durable-jev/rule-engine'
import { z } from 'zod'
import type { DurableOnce, SqlDatabase } from './define-evaluator.js'

/** A JSON merge patch (RFC 7386) over a case's data: the revision a proposal or a what-if applies. */
export type JsonMergePatch = { [key: string]: unknown }

/**
 * The reads of a database a read tool may do. A read tool receives a read-only handle: no
 * statement it prepares can change data, and `SqlDatabase` satisfies this type.
 */
export interface ReadOnlySqlDatabase {
  prepare(sql: string): ReadOnlySqlStatement
}

/** One prepared read of a {@link ReadOnlySqlDatabase}; parameters are positional. */
export interface ReadOnlySqlStatement {
  get(...parameters: unknown[]): unknown
  all(...parameters: unknown[]): unknown[]
}

/**
 * What a read tool gets when the system starts it: the read-only database of its owning agent
 * and the materials folder. A read tool has no `durable` port, so it cannot record anything.
 */
export interface ReadToolContext {
  db: ReadOnlySqlDatabase
  materialsDirectory: string
}

/**
 * What a draft tool gets when the system starts it: the database of its owning agent, the
 * durable-execution port that makes a draft idempotent, and the materials folder.
 */
export interface DraftToolContext {
  db: SqlDatabase
  durable: DurableOnce
  materialsDirectory: string
}

/**
 * What a tool gets with each call: the case under investigation, the investigation, and `trial`,
 * which evaluates the rules on the case as if the patch had been applied and returns every
 * rule's outcome without changing the case.
 */
export interface ToolCallContext<Case = unknown> {
  case: Case
  /** `caseRevision` is the revision the investigation began on; the case may have moved on since. */
  investigation: { id: string; incident: unknown; caseRevision: number }
  trial(patch: JsonMergePatch): Promise<readonly RuleOutcome[]>
}

/**
 * What a draft tool gets with each call: everything a read tool gets, and `record`, which appends
 * an event to the case's timeline. Call it inside the `durable.once` operation so a repeated call
 * records one event.
 */
export interface DraftToolCallContext<Case = unknown> extends ToolCallContext<Case> {
  record(eventName: string, payload: Record<string, unknown>): void
}

/**
 * The function a tool's `create` returns. Declared as a method so a tool with concrete types
 * fits in a list of `ToolDefinition` (method parameters are checked bivariantly). The output is
 * validated against the tool's `output` schema; a thrown error is reported to the investigation
 * as a failed call.
 */
export type ToolFunction<
  Input,
  Output,
  Case,
  Call extends ToolCallContext<Case> = ToolCallContext<Case>,
> = {
  run(input: Input, call: Call): Output | Promise<Output>
}['run']

interface ToolBase<Input, Output> {
  /** Kebab-case; names the file `src/tools/<id>.ts` and is the name the model sees. */
  id: string
  /** When to use the tool and when not to: 20 to 400 characters, the only prose a model reads. */
  description: string
  /**
   * The arguments, a zod schema whose root is an object. Put per-field text in
   * `.meta({ description })`; the model receives `z.toJSONSchema(input)`.
   */
  input: z.ZodType<Input>
  /** The result, validated by the core before the model sees it. */
  output: z.ZodType<Output>
  /** At least one valid input; `validateDomain` parses each with `input`. */
  examples: readonly [Input, ...Input[]]
  /**
   * A sentence the console shows while the tool runs, with `{field}` placeholders for top-level
   * input fields, such as `'Searches spare capacity for {legId}'`. Never sent to a model.
   */
  activity: string
}

/** A tool that only reads. Its `create` gets no durable port and a read-only database. */
export interface ReadToolDefinition<Case = unknown, Input = unknown, Output = unknown>
  extends ToolBase<Input, Output> {
  mode: 'read'
  /** Called once per agent start; the returned function is called once per tool call. */
  create(context: ReadToolContext): ToolFunction<Input, Output, Case>
}

/** A tool that records a draft, idempotently through `context.durable`, for a person to confirm. */
export interface DraftToolDefinition<Case = unknown, Input = unknown, Output = unknown>
  extends ToolBase<Input, Output> {
  mode: 'draft'
  /** Called once per agent start; the returned function is called once per tool call. */
  create(context: DraftToolContext): ToolFunction<Input, Output, Case, DraftToolCallContext<Case>>
}

/**
 * Domain code an investigation calls to read evidence or record a draft for a person to confirm.
 * A tool never changes a case and never makes a decision. `mode` decides the capabilities of
 * `create`: a `read` tool cannot even name `durable`.
 */
export type ToolDefinition<Case = unknown, Input = unknown, Output = unknown> =
  | ReadToolDefinition<Case, Input, Output>
  | DraftToolDefinition<Case, Input, Output>

/**
 * Declares a tool. A typed identity function that infers `Input` and `Output` from the schemas.
 *
 * @example
 * export const readClaimNotes = defineTool({
 *   id: 'read-claim-notes',
 *   description: 'Reads the notes of the claim under investigation. Use it before judging fraud.',
 *   mode: 'read',
 *   input: z.object({ limit: z.number().int().meta({ description: 'Newest notes first' }) }),
 *   output: z.object({ notes: z.array(z.string()) }),
 *   examples: [{ limit: 5 }],
 *   activity: 'Reads the newest {limit} claim notes',
 *   create: () => () => ({ notes: [] }),
 * })
 */
export function defineTool<Case, Input, Output>(
  definition: ToolDefinition<Case, Input, Output>,
): ToolDefinition<Case, Input, Output> {
  return definition
}

/** A JSON Schema whose root is an object. */
export type ObjectJsonSchema = { type: 'object'; [keyword: string]: unknown }

/** Exactly what a model receives for a tool: its name, its description and its input schema. */
export interface ToolContract {
  name: string
  description: string
  inputSchema: ObjectJsonSchema
}

/**
 * The JSON Schema of a tool's input as a model sees it (`$schema` left out). Throws when the
 * schema cannot be expressed in JSON Schema or its root is not an object.
 */
export function inputSchemaOf(tool: Pick<ToolDefinition, 'id' | 'input'>): ObjectJsonSchema {
  const { $schema, ...schema } = z.toJSONSchema(tool.input, { io: 'input' })
  if (schema.type !== 'object') {
    throw new Error(`the input of tool ${tool.id} must be an object schema, not ${schema.type}`)
  }
  return { ...schema, type: 'object' }
}

/**
 * What a model receives for each tool, in a deterministic order (by id). `activity`, `output`
 * and `examples` are not part of it.
 *
 * @example
 * toolContracts(domain.tools).map((tool) => tool.name) // ['check-plan', 'get-case']
 */
export function toolContracts(tools: readonly ToolDefinition[]): ToolContract[] {
  return [...tools]
    .sort((first, second) => Number(first.id > second.id) - Number(first.id < second.id))
    .map((tool) => ({
      name: tool.id,
      description: tool.description,
      inputSchema: inputSchemaOf(tool),
    }))
}
