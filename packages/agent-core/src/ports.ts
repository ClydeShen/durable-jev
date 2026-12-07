/**
 * The five ports of the rule core (spec section 18). The rule core owns the rules, their
 * evaluation, the case lifecycle and the human gates; everything it needs from outside goes
 * through one of these named interfaces. Each adapter named below exists today.
 *
 * | Port              | Interface                    | Adapters                                              |
 * | ----------------- | ---------------------------- | ----------------------------------------------------- |
 * | Persistence       | {@link CaseRepository}       | `CaseStore` (SQLite)                                  |
 * | Durable execution | {@link DurableExecution}     | {@link sqliteDurableExecution}; Pi Durable for runs   |
 * | Judge             | `Judge`                      | `ScriptedJudge`, `JevJudge`, the structured-output judge |
 * | Transport         | `AgentClient`                | `LocalAgentClient`, `HttpAgentClient`, `A2aAgentClient` |
 * | Identity          | `IdentityProvider`           | `demoHeaderIdentity` (in `@durable-jev/service-kit`)  |
 */
import type { BusinessCase, HumanTask } from '@durable-jev/contracts'
import type { RuleOutcome } from '@durable-jev/rule-engine'
import { type Db, type OutboxEvent, type OutboxEventDraft, runOnce } from '@durable-jev/store'

/** A stored case with its completion and last-update times. */
export interface CaseRecord<T extends BusinessCase = BusinessCase> {
  data: T
  completedAt?: string
  updatedAt: string
}

/**
 * Persistence port: the operations `CaseRuntime` and `LocalAgentClient` use to keep one agent's
 * cases, rule results, human tasks and outbox.
 *
 * Invariants: a case transition is one `transaction` that writes the case, its results, its
 * tasks and the outbox event together, so a failure leaves none of them (one owner per
 * transition, spec section 12); `putCase` validates through `parse` before it writes; reads
 * return what the last committed transaction wrote. Domain code never sees this port: a domain's
 * own tables go through `SqlDatabase` in `@durable-jev/domain-contract`.
 *
 * Adapter: `CaseStore` (SQLite through `better-sqlite3`). Its failures are the thrown errors of
 * the database and of `parse`; nothing is retried.
 */
export interface CaseRepository<T extends BusinessCase = BusinessCase> {
  parse(input: unknown): T
  /** Runs `work` in one immediate transaction; a throw rolls every write back. */
  transaction<Result>(work: () => Result): Result
  putCase(data: T, now: string): void
  caseRecord(caseId: string): CaseRecord<T> | undefined
  outcomes(caseId: string): RuleOutcome[]
  replaceOutcomes(caseId: string, outcomes: readonly RuleOutcome[]): void
  foreignOutcomes(caseId: string): RuleOutcome[]
  replaceForeignOutcomes(caseId: string, outcomes: readonly RuleOutcome[]): void
  tasksOf(caseId: string): HumanTask[]
  task(humanTaskId: string): HumanTask | undefined
  openTasks(): HumanTask[]
  putTasks(tasks: readonly HumanTask[]): void
  /** Appends an event to the outbox inside the current transaction. */
  record(event: OutboxEventDraft): void
  /** Outbox events not yet acknowledged, in order. */
  pendingEvents(): OutboxEvent[]
  acknowledgeEvents(eventIds: readonly string[]): void
  /** Forgets every case, or only the given one. */
  clear(caseId?: string): void
}

/**
 * Durable-execution port: an effect that happens at most once per operation id.
 *
 * Invariants: the first call with an `operationId` runs `apply` and stores its result with the
 * effect in one transaction (`status: 'applied'`); a later call with the same id and an equal
 * request returns the stored result without running `apply` (`status: 'duplicate'`); the same id
 * with a different request or kind throws `OperationConflictError`, and `apply` does not run.
 * A throw from `apply` rolls the effect back and stores nothing, so the call can be retried.
 *
 * Adapter: {@link sqliteDurableExecution}. Two other durability mechanisms are not behind this
 * interface: case transitions are durable through the case store's transaction plus the outbox
 * (see {@link CaseRepository}), and long investigations are durable on Pi Durable
 * (`DurableInvestigator` in `@durable-jev/agent-harness`), which resumes a run after a restart.
 */
export interface DurableExecution {
  once<R>(
    operation: { operationId: string; kind: string; request: unknown },
    apply: () => R,
  ): { status: 'applied' | 'duplicate'; result: R }
}

/** The SQLite adapter of {@link DurableExecution}: the `operations` table of the agent's store. */
export function sqliteDurableExecution(db: Db): DurableExecution {
  return { once: (operation, apply) => runOnce(db, operation, apply) }
}

/*
 * Judge port. `Judge` (re-exported above) answers one question about a case's facts with a
 * validated judgement: `choice` or `noul`, with probabilities in [0, 1] and labels from the
 * question's options. `judgementEvaluator` validates every answer: a malformed answer becomes an
 * `ERROR` result of the rule, never a pass. A judge that throws (a rejected provider request, an
 * unknown scripted question) gives `ERROR` too and is not retried. Adapters: `ScriptedJudge`
 * (offline, by question id), `JevJudge` (Jev HTTP API) and the structured-output judge.
 *
 * Transport port. `AgentClient` is the one surface through which the coordinator reads and
 * drives an agent: submit, evaluate, state, decide, openTasks, events, acknowledgeEvents, reset.
 * Every adapter returns the same outcomes for the same case; a wire adapter rejects invalid
 * input before it reaches the agent and reports a failure as a thrown error. Adapters:
 * `LocalAgentClient` (in process), `HttpAgentClient` (native HTTP) and `A2aAgentClient` (A2A).
 *
 * Identity port. `IdentityProvider` in `@durable-jev/service-kit` turns a request into an
 * `Actor` or throws a 401 `HttpError`. Adapter: `demoHeaderIdentity` (`x-demo-role`,
 * `x-demo-user`).
 */
