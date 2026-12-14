import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, describe, expect, it } from 'vitest'
import { readyBanner, waitUntilReady } from './ready.js'
import { domainUiPort, domainUiUrls, loadServices, servicesOf } from './services.js'

const repositoryRoot = fileURLToPath(new URL('../../../', import.meta.url))

const agent = (name: string, port: number) => ({
  name,
  entry: 'apps/agent/dist/main.js',
  port,
  controllable: true,
  env: { AGENT_ID: name, DOMAINS: 'logistics' },
})

function closeServer(server: Server): Promise<void> {
  return new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()))
  })
}

async function startStubServer(rootStatus = 200): Promise<{ server: Server; url: string }> {
  const server = createServer((request, response) => {
    if (request.url === '/api/cases') {
      response.writeHead(200, { 'content-type': 'application/json' })
      response.end(JSON.stringify([{ caseId: 'CASE-001' }]))
      return
    }
    response.writeHead(rootStatus, { 'content-type': 'text/html' })
    response.end('<html><body>ok</body></html>')
  })
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', resolve)
  })
  const { port } = server.address() as AddressInfo
  return { server, url: `http://127.0.0.1:${port}` }
}

describe('launcher services', () => {
  const servers: Server[] = []

  afterEach(async () => {
    for (const server of servers.splice(0)) await closeServer(server)
  })

  it('starts normally without DOMAIN_UI_DIST when domain has no ui/dist', async () => {
    expect(await loadServices('logistics', { domainUiExists: () => false })).toEqual([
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
    expect(domainUiUrls('logistics', { domainUiExists: () => false })).toEqual([])
    const banner = readyBanner('http://localhost:4100', 'scripted', [])
    expect(banner).toContain('http://localhost:4100')
    expect(banner).not.toContain('logistics:')
  })

  it('configures coordinator DOMAIN_UI_DIST and announces domain UI URL when ui/dist exists', async () => {
    const services = await loadServices('logistics', { domainUiExists: () => true })
    const coordinator = services.find((service) => service.name === 'order-coordination')
    expect(coordinator?.env).toEqual({
      DOMAINS: 'logistics',
      CONTROL_URL: 'http://localhost:4199',
      AGENT_ENDPOINTS:
        'cargo-assurance=http://localhost:4101,transport-planning=http://localhost:4102,commercial-control=http://localhost:4103,destination-compliance=http://localhost:4104',
      DOMAIN_UI_DIST: join(repositoryRoot, 'domains', 'logistics', 'ui', 'dist'),
      DOMAIN_UI_PORT: String(domainUiPort),
    })

    const uis = domainUiUrls('logistics', { domainUiExists: () => true })
    expect(uis).toEqual([{ domainId: 'logistics', url: `http://localhost:${domainUiPort}` }])

    const banner = readyBanner('http://localhost:4100', 'scripted', uis)
    expect(banner).toContain('http://localhost:4100')
    expect(banner).toContain(`logistics: http://localhost:${domainUiPort}`)
  })

  it('waits until both console and announced domain UI answer on / and /api/cases', async () => {
    const consoleStub = await startStubServer(200)
    const domainStub = await startStubServer(200)
    const failingRootStub = await startStubServer(404)
    servers.push(consoleStub.server, domainStub.server, failingRootStub.server)

    expect(
      await waitUntilReady(
        consoleStub.url,
        [{ domainId: 'logistics', url: domainStub.url }],
        2_000,
      ),
    ).toBe(true)

    expect(
      await waitUntilReady(
        consoleStub.url,
        [{ domainId: 'logistics', url: failingRootStub.url }],
        200,
      ),
    ).toBe(false)
  })

  it('numbers agent ports in declaration order from the domain', async () => {
    const { default: logistics } = await import('@durable-jev/domain-logistics')
    const services = servicesOf(
      { ...logistics, agents: [...logistics.agents].reverse() },
      'logistics',
      { domainUiExists: () => false },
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
