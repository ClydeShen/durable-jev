/**
 * What a host implements or supplies to the rule core: persistence (`CaseRepository`), durable
 * execution (`DurableExecution`), the judge (`Judge`) and the agent transport (`AgentClient`).
 * The identity port, `IdentityProvider`, lives in `@durable-jev/service-kit`.
 */
export type { AgentCaseState, AgentClient } from './agent-client.js'
export type { CaseRecord, CaseRepository } from './case-repository.js'
export type { DurableExecution } from './durable-execution.js'
export type { Judge } from './judge.js'
