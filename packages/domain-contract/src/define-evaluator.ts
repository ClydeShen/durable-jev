import type { LeafEvaluation, LeafInput } from '@durable-jev/rule-engine'
import type { Migration } from './migration.js'

/**
 * What a rule's evaluator receives: the rule, its scope, the case's facts, the policy parameters
 * and the results of the rules it depends on. The rule engine owns this type.
 */
export type EvaluatorInput = LeafInput

/**
 * What an evaluator returns: a rule status and optionally the value it observed. It must be a
 * pure function of the input and the evaluator's own storage: the same input gives the same
 * result. A thrown error becomes an `ERROR` result for that rule.
 */
export type EvaluatorResult = LeafEvaluation

/**
 * The persistence port a domain sees: the subset of a synchronous SQLite database that
 * `better-sqlite3` satisfies without the domain importing it.
 */
export interface SqlDatabase {
  prepare(sql: string): SqlStatement
  exec(sql: string): unknown
  /** Wraps a function so each call runs in one transaction. */
  transaction<Args extends unknown[], Result>(
    run: (...args: Args) => Result,
  ): (...args: Args) => Result
}

/** One prepared statement of a {@link SqlDatabase}; parameters are positional. */
export interface SqlStatement {
  run(...parameters: unknown[]): unknown
  get(...parameters: unknown[]): unknown
  all(...parameters: unknown[]): unknown[]
}

/**
 * The durable-execution port as a domain sees it: runs `apply` at most once per `operationId`.
 * A repeated call with the same id and request returns `status: 'duplicate'` and the stored
 * result without running `apply`; the same id with a different request or kind throws.
 */
export interface DurableOnce {
  once<R>(
    operation: { operationId: string; kind: string; request: unknown },
    apply: () => R,
  ): { status: 'applied' | 'duplicate'; result: R }
}

/**
 * What an evaluator gets when the system starts it: the database of its owning agent, which
 * already has the migrations of the evaluator and its agent applied, and the materials folder.
 */
export interface EvaluatorContext {
  db: SqlDatabase
  /** The durable-execution port: effects that must happen at most once per operation id. */
  durable: DurableOnce
  materialsDirectory: string
}

/**
 * Domain code that computes the result of rules of the code evaluation kind.
 *
 * `id` is kebab-case, equals the `evaluation.ref` of every code rule that uses it, and names the
 * file `src/evaluators/<id>.ts`. New domains use plain ids and no `materialRefs`. `owner` is the id of a declared agent. `validateDomain` rejects
 * a code rule whose ref is no evaluator id, and an evaluator whose owner is no declared agent.
 */
export interface EvaluatorDefinition {
  id: string
  description: string
  /** Id of the agent that runs this evaluator. */
  owner: string
  /**
   * Other `evaluation.ref` values that also select this evaluator. Only for materials the owner
   * keeps unedited (for example a rule written with `ref: "R29"`); an alias must not equal any
   * other evaluator id or alias. `validateDomain` accepts a code rule whose ref is the id or an
   * alias.
   */
  materialRefs?: string[]
  /** Tables the evaluator needs; applied to the owning agent's database. */
  migrations?: Migration[]
  /** Called once per agent start; the returned function is called once per rule evaluation. */
  create(
    context: EvaluatorContext,
  ): (input: EvaluatorInput) => EvaluatorResult | Promise<EvaluatorResult>
}

/**
 * Declares an evaluator. A typed identity function.
 *
 * @example
 * export const ledgerLookup = defineEvaluator({
 *   id: 'ledger-lookup',
 *   description: 'Passes when the ledger holds the claim',
 *   owner: 'intake',
 *   create: ({ db }) => () => ({ status: db.prepare('SELECT 1').get() ? 'PASS' : 'FAIL' }),
 * })
 */
export function defineEvaluator(definition: EvaluatorDefinition): EvaluatorDefinition {
  return definition
}

/**
 * The `evaluation.ref` values that select an evaluator: its id first, then its `materialRefs`.
 *
 * @example
 * evaluatorRefs({ id: 'ledger-lookup', materialRefs: ['R29'], ...rest }) // ['ledger-lookup', 'R29']
 */
export function evaluatorRefs(evaluator: EvaluatorDefinition): string[] {
  return [evaluator.id, ...(evaluator.materialRefs ?? [])]
}
