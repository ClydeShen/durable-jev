import type { BusinessCase, HumanTask } from '@durable-jev/contracts'
import type { RuleOutcome } from '@durable-jev/rule-engine'
import type { OutboxEvent, OutboxEventDraft } from '@durable-jev/store'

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
