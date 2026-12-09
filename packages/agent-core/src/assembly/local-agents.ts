import { join } from 'node:path'
import type { BusinessCase, JudgeName } from '@durable-jev/contracts'
import type { DomainDefinition } from '@durable-jev/domain-contract'
import type { Judge } from '@durable-jev/model-providers'
import type { CaseView } from '../services/case-runtime.js'
import { caseStatusOf } from '../services/case-status.js'
import { type CompletionResult, completeCase } from '../services/complete-case.js'
import { CaseOrchestrator } from '../services/orchestration.js'
import type { RulePack } from '../services/rule-pack.js'
import {
  type AssembledAgent,
  assembleAgent,
  coordinatorIdOf,
  domainRulePack,
} from './agent-assembly.js'

export interface LocalAgentsOptions {
  /** Keeps each agent's store in this directory so it survives a restart; in memory otherwise. */
  dataDirectory?: string
  judgeFor(caseData: BusinessCase): Judge
  judges?: Partial<Record<JudgeName, (caseData: BusinessCase) => Judge>>
  now(): string
}

export interface LocalAgents {
  domain: DomainDefinition
  orchestrator: CaseOrchestrator
  coordinator: AssembledAgent
  agents: ReadonlyMap<string, AssembledAgent>
  agent(agentId: string): AssembledAgent
  rulePack: RulePack
  /** The case as all agents see it: the coordinator's record with every agent's outcomes and tasks. */
  view(caseId: string): Promise<CaseView>
  status(caseId: string): Promise<ReturnType<typeof caseStatusOf>>
  complete(caseId: string, actor: { id: string; role: string }): Promise<CompletionResult>
  /** Call after outstanding work and investigations have settled. */
  close(): void
}

function agentOrder(domain: DomainDefinition, rulePack: RulePack): string[] {
  const declared = domain.agents.map((agent) => agent.id)
  const owners = rulePack.ruleSet.rules.map((rule) => rule.owner)
  return [...new Set([...owners, ...declared])]
}

export function createLocalAgents(
  domain: DomainDefinition,
  options: LocalAgentsOptions,
): LocalAgents {
  const rulePack = domainRulePack(domain)
  const agents = new Map(
    agentOrder(domain, rulePack).map((agentId) => [
      agentId,
      assembleAgent({
        domain,
        agentId,
        databasePath: options.dataDirectory
          ? join(options.dataDirectory, `${agentId}.sqlite`)
          : ':memory:',
        judgeFor: options.judgeFor,
        ...(options.judges ? { judges: options.judges } : {}),
        now: options.now,
      }),
    ]),
  )
  const coordinator = agents.get(coordinatorIdOf(domain, rulePack))
  if (!coordinator) throw new Error(`no agent owns the gate rule ${domain.completion.gateRule}`)
  const orchestrator = new CaseOrchestrator(
    [...agents.values()].map((agent) => agent.client),
    rulePack.ruleSet,
    (caseId) => coordinator.store.caseRecord(caseId)?.data,
  )
  const view = async (caseId: string): Promise<CaseView> => {
    const { outcomes, tasks } = await orchestrator.state(caseId)
    return { record: coordinator.runtime.view(caseId).record, outcomes, tasks }
  }
  return {
    domain,
    orchestrator,
    coordinator,
    agents,
    agent: (agentId) => {
      const agent = agents.get(agentId)
      if (!agent) throw new Error(`no agent ${agentId}`)
      return agent
    },
    rulePack,
    view,
    status: async (caseId) => caseStatusOf(await view(caseId), domain.completion),
    complete: (caseId, actor) =>
      completeCase(
        orchestrator,
        coordinator.store,
        domain.completion,
        domain.presentation.roleLabels,
        caseId,
        actor,
        options.now,
      ),
    close: () => {
      for (const agent of agents.values()) agent.store.db.close()
    },
  }
}
