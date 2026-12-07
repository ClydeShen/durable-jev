import {
  createLocalAgents,
  domainRulePack,
  type LocalAgents,
  type LocalAgentsOptions,
  reviseCase,
} from '@durable-jev/agent-core'
import type { DomainDefinition } from '@durable-jev/domain-contract'
import logistics, { type Order } from '@durable-jev/domain-logistics'

export const domain: DomainDefinition = logistics
export const materials: string = logistics.materialsDirectory

/** The logistics domain with another materials folder, such as a candidate rule pack. */
export const domainWith = (materialsDirectory: string): DomainDefinition => ({
  ...logistics,
  materialsDirectory,
})

export function loadLogisticsRulePack(materialsDirectory: string = materials) {
  return domainRulePack(domainWith(materialsDirectory))
}

export function applyRevision(order: Order, patch: Record<string, unknown>): Order {
  return reviseCase(logistics, order, patch)
}

export function createLogisticsAgents(
  options: LocalAgentsOptions & { materialsDirectory?: string },
): LocalAgents {
  return createLocalAgents(domainWith(options.materialsDirectory ?? materials), options)
}
