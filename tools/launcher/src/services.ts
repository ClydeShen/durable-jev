import { coordinatorIdOf, domainIdsOf, loadDomains } from '@durable-jev/agent-core'
import type { DomainDefinition } from '@durable-jev/domain-contract'

export interface ServiceDefinition {
  name: string
  entry: string
  port: number
  controllable: boolean
  env?: Record<string, string>
}

export const controlPort = 4199
export const coordinatorPort = 4100
export const consoleUrl = `http://localhost:${coordinatorPort}`

export function servicesOf(
  domain: DomainDefinition,
  domains: string,
): readonly ServiceDefinition[] {
  const coordinatorId = coordinatorIdOf(domain)
  const agents = domain.agents
    .filter((agent) => agent.id !== coordinatorId)
    .map(
      (agent, index): ServiceDefinition => ({
        name: agent.id,
        entry: 'apps/agent/dist/main.js',
        port: coordinatorPort + 1 + index,
        controllable: true,
        env: { AGENT_ID: agent.id, DOMAINS: domains },
      }),
    )
  const coordinator: ServiceDefinition = {
    name: coordinatorId,
    entry: 'apps/coordinator/dist/main.js',
    port: coordinatorPort,
    controllable: false,
    env: {
      DOMAINS: domains,
      CONTROL_URL: `http://localhost:${controlPort}`,
      AGENT_ENDPOINTS: agents
        .map((agent) => `${agent.name}=http://localhost:${agent.port}`)
        .join(','),
    },
  }
  return [...agents, coordinator]
}

export async function loadServices(
  setting: string = process.env.DOMAINS ?? 'logistics',
): Promise<readonly ServiceDefinition[]> {
  const [domain, ...others] = await loadDomains(domainIdsOf(setting), (name) => import(name))
  if (!domain || others.length > 0) throw new Error('the launcher runs exactly one domain')
  return servicesOf(domain, setting)
}
