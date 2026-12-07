import { describe, expect, it } from 'vitest'
import { loadServices, servicesOf } from './services.js'

const agent = (name: string, port: number) => ({
  name,
  entry: 'apps/agent/dist/main.js',
  port,
  controllable: true,
  env: { AGENT_ID: name, DOMAINS: 'logistics' },
})

describe('launcher services', () => {
  it('keeps the logistics demo service list exactly as before', async () => {
    expect(await loadServices('logistics')).toEqual([
      agent('cargo-assurance', 4101),
      agent('transport-planning', 4102),
      agent('commercial-control', 4103),
      agent('destination-compliance', 4104),
      {
        name: 'order-coordination',
        entry: 'apps/coordinator/dist/main.js',
        port: 4100,
        controllable: false,
        env: {
          DOMAINS: 'logistics',
          CONTROL_URL: 'http://localhost:4199',
          AGENT_ENDPOINTS:
            'cargo-assurance=http://localhost:4101,transport-planning=http://localhost:4102,commercial-control=http://localhost:4103,destination-compliance=http://localhost:4104',
        },
      },
    ])
  })

  it('numbers agent ports in declaration order from the domain', async () => {
    const { default: logistics } = await import('@durable-jev/domain-logistics')
    const services = servicesOf(
      { ...logistics, agents: [...logistics.agents].reverse() },
      'logistics',
    )
    expect(services.map((service) => [service.name, service.port])).toEqual([
      ['destination-compliance', 4101],
      ['commercial-control', 4102],
      ['transport-planning', 4103],
      ['cargo-assurance', 4104],
      ['order-coordination', 4100],
    ])
  })
})
