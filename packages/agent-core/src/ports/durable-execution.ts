/**
 * Durable-execution port: an effect that happens at most once per operation id.
 *
 * Invariants: the first call with an `operationId` runs `apply` and stores its result with the
 * effect in one transaction (`status: 'applied'`); a later call with the same id and an equal
 * request returns the stored result without running `apply` (`status: 'duplicate'`); the same id
 * with a different request or kind throws `OperationConflictError`, and `apply` does not run.
 * A throw from `apply` rolls the effect back and stores nothing, so the call can be retried.
 *
 * Adapter: `sqliteDurableExecution` in `@durable-jev/agent-core/adapters`. Two other durability mechanisms are not behind this
 * interface: case transitions are durable through the case store's transaction plus the outbox
 * (see `CaseRepository`), and long investigations are durable on Pi Durable
 * (`DurableInvestigator` in `@durable-jev/agent-harness`), which resumes a run after a restart.
 */
export interface DurableExecution {
  once<R>(
    operation: { operationId: string; kind: string; request: unknown },
    apply: () => R,
  ): { status: 'applied' | 'duplicate'; result: R }
}
