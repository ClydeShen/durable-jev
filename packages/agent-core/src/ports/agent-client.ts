import type { AgentId, BusinessCase, HumanTask } from '@durable-jev/contracts'
import type { Decision, HumanAction } from '@durable-jev/human-tasks'
import type { RuleOutcome } from '@durable-jev/rule-engine'
import type { OutboxEvent } from '@durable-jev/store'

export interface AgentCaseState {
  caseRevision?: number
  outcomes: RuleOutcome[]
  tasks: HumanTask[]
}

/**
 * Transport port: the one surface through which the coordinator reads and drives an agent.
 *
 * Every adapter returns the same outcomes for the same case; a wire adapter rejects invalid
 * input before it reaches the agent and reports a failure as a thrown error.
 *
 * Adapters: `LocalAgentClient` (in process, `@durable-jev/agent-core`), `HttpAgentClient`
 * (native HTTP) and `A2aAgentClient` (A2A), the last two in `@durable-jev/agent-transport`.
 */
export interface AgentClient {
  readonly agentId: AgentId
  submit(data: BusinessCase): Promise<AgentCaseState>
  evaluate(caseId: string, foreign: readonly RuleOutcome[]): Promise<AgentCaseState>
  state(caseId: string): Promise<AgentCaseState>
  decide(humanTaskId: string, action: HumanAction): Promise<Decision>
  openTasks(): Promise<HumanTask[]>
  events(): Promise<OutboxEvent[]>
  acknowledgeEvents(eventIds: readonly string[]): Promise<void>
  /** Forgets every case, or only the given one. */
  reset(caseId?: string): Promise<void>
}
