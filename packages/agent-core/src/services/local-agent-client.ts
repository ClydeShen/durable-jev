import type { AgentId, BusinessCase, HumanTask } from '@durable-jev/contracts'
import type { Decision, HumanAction } from '@durable-jev/human-tasks'
import type { RuleOutcome } from '@durable-jev/rule-engine'
import type { OutboxEvent } from '@durable-jev/store'
import type { AgentCaseState, AgentClient, CaseRepository } from '../ports/index.js'
import type { CaseRuntime, CaseView } from './case-runtime.js'

const stateOf = (view: CaseView): AgentCaseState => ({
  caseRevision: view.record.data.caseRevision,
  outcomes: view.outcomes,
  tasks: view.tasks,
})

export class LocalAgentClient<T extends BusinessCase = BusinessCase> implements AgentClient {
  constructor(
    readonly agentId: AgentId,
    private readonly runtime: CaseRuntime<T>,
    private readonly store: CaseRepository<T>,
  ) {}

  async submit(data: BusinessCase): Promise<AgentCaseState> {
    return stateOf(await this.runtime.submit(data))
  }

  async evaluate(caseId: string, foreign: readonly RuleOutcome[]): Promise<AgentCaseState> {
    return stateOf(await this.runtime.evaluate(caseId, foreign))
  }

  async state(caseId: string): Promise<AgentCaseState> {
    return this.store.caseRecord(caseId)
      ? stateOf(this.runtime.view(caseId))
      : { outcomes: [], tasks: [] }
  }

  decide(humanTaskId: string, action: HumanAction): Promise<Decision> {
    return this.runtime.decide(humanTaskId, action)
  }

  async openTasks(): Promise<HumanTask[]> {
    return this.store.openTasks()
  }

  async events(): Promise<OutboxEvent[]> {
    return this.store.pendingEvents()
  }

  async acknowledgeEvents(eventIds: readonly string[]): Promise<void> {
    this.store.acknowledgeEvents(eventIds)
  }

  async reset(caseId?: string): Promise<void> {
    this.store.clear(caseId)
  }
}
