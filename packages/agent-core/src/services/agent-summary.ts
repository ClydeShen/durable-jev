import {
  type AgentId,
  type EvaluationKind,
  evaluationKindSchema,
  type Role,
} from '@durable-jev/contracts'
import type { CaseStore } from '../adapters/case-store.js'
import type { RulePack } from './rule-pack.js'

/** The domain an agent belongs to, as its summary and Agent Card report it. */
interface DomainIdentity {
  id: string
  version: string
}

export interface AgentSummary {
  agentId: AgentId
  domain: DomainIdentity
  rulePackVersion: string
  /** The rule pack the agent runs; one today. */
  rulePacks: { policyVersion: string; ruleSetVersion: string }[]
  /** The evaluation kinds the agent's rules use, in the order of the contract's list. */
  evaluationKinds: EvaluationKind[]
  rulesByKind: Partial<Record<EvaluationKind, number>>
  cases: number
  openTasksByRole: Partial<Record<Role, number>>
}

function countBy<T extends string>(values: readonly T[]): Partial<Record<T, number>> {
  const counts: Partial<Record<T, number>> = {}
  for (const value of values) counts[value] = (counts[value] ?? 0) + 1
  return counts
}

export function agentSummary(
  agentId: AgentId,
  rulePack: RulePack,
  store: CaseStore,
  domain: DomainIdentity,
): AgentSummary {
  const owned = rulePack.ruleSet.rules.filter((rule) => rule.owner === agentId)
  const rulesByKind = countBy(owned.map((rule) => rule.evaluation.kind))
  return {
    agentId,
    domain,
    rulePackVersion: `${rulePack.policyVersion}/${rulePack.ruleSet.ruleSetVersion}`,
    rulePacks: [
      { policyVersion: rulePack.policyVersion, ruleSetVersion: rulePack.ruleSet.ruleSetVersion },
    ],
    evaluationKinds: evaluationKindSchema.options.filter((kind) => kind in rulesByKind),
    rulesByKind,
    cases: store.cases().length,
    openTasksByRole: countBy(store.openTasks().map((task) => task.requiredRole)),
  }
}
