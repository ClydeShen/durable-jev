import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { coordinatorIdOf, domainIdsOf, loadDomains } from '@durable-jev/agent-core'
import type { DomainDefinition } from '@durable-jev/domain-contract'

export interface ServiceDefinition {
  name: string
  entry: string
  port: number
  controllable: boolean
  env?: Record<string, string>
}

export interface DomainUiUrl {
  domainId: string
  url: string
}

interface ServicesOptions {
  domainUiExists?: (domainId: string) => boolean
}

export const controlPort = 4199
const coordinatorPort = 4100
export const domainUiPort = 4180
export const consoleUrl = `http://localhost:${coordinatorPort}`

const repositoryRoot = fileURLToPath(new URL('../../../', import.meta.url))
const domainUiDistOf = (domainId: string) => join(repositoryRoot, 'domains', domainId, 'ui', 'dist')
const defaultDomainUiExists = (domainId: string) => existsSync(domainUiDistOf(domainId))

export function domainUiUrls(
  domains: string = process.env.DOMAINS ?? 'logistics',
  options: ServicesOptions = {},
): readonly DomainUiUrl[] {
  const domainUiExists = options.domainUiExists ?? defaultDomainUiExists
  return domainIdsOf(domains)
    .filter((domainId) => domainUiExists(domainId))
    .map((domainId) => ({ domainId, url: `http://localhost:${domainUiPort}` }))
}

export function servicesOf(
  domain: DomainDefinition,
  domains: string,
  options: ServicesOptions = {},
): readonly ServiceDefinition[] {
  const domainUiExists = options.domainUiExists ?? defaultDomainUiExists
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
  const domainUiEnv: Record<string, string> = domainUiExists(domain.id)
    ? { DOMAIN_UI_DIST: domainUiDistOf(domain.id), DOMAIN_UI_PORT: String(domainUiPort) }
    : {}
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
      ...domainUiEnv,
    },
  }
  return [...agents, coordinator]
}

export async function loadServices(
  setting: string = process.env.DOMAINS ?? 'logistics',
  options: ServicesOptions = {},
): Promise<readonly ServiceDefinition[]> {
  const [domain, ...others] = await loadDomains(domainIdsOf(setting), (name) => import(name))
  if (!domain || others.length > 0) throw new Error('the launcher runs exactly one domain')
  return servicesOf(domain, setting, options)
}
