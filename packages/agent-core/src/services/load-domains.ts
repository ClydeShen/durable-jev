import { type DomainDefinition, validateDomain } from '@durable-jev/domain-contract'

const domainPackageName = (id: string) => `@durable-jev/domain-${id}`

export function domainIdsOf(setting: string | undefined): string[] {
  const ids = (setting ?? '')
    .split(',')
    .map((id) => id.trim())
    .filter((id) => id !== '')
  if (ids.length === 0) throw new Error('DOMAINS is required: the ids of the domains to run')
  return ids
}

export async function loadDomains(
  ids: readonly string[],
  importDomain: (packageName: string) => Promise<unknown>,
): Promise<DomainDefinition[]> {
  const domains: DomainDefinition[] = []
  for (const id of ids) {
    const loaded = (await importDomain(domainPackageName(id))) as { default?: DomainDefinition }
    const domain = loaded.default
    if (!domain || domain.id !== id) {
      throw new Error(`${domainPackageName(id)} must default-export the domain ${id}`)
    }
    const { issues } = validateDomain(domain)
    if (issues.length > 0) {
      const lines = issues.map((issue) => `- ${issue.contractType} ${issue.path}: ${issue.message}`)
      throw new Error(`domain ${id} is invalid:\n${lines.join('\n')}`)
    }
    domains.push(domain)
  }
  const agentIds = domains.flatMap((domain) => domain.agents.map((agent) => agent.id))
  const repeated = agentIds.find((agentId, index) => agentIds.indexOf(agentId) !== index)
  if (repeated) throw new Error(`agent id ${repeated} is declared by more than one domain`)
  return domains
}
