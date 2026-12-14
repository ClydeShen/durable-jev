import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { type A2aAgentCard, endpoints, errorResponse } from '@durable-jev/agent-api'
import {
  createLocalAgents,
  type InvestigationDesk,
  loadCaseCatalog,
  scriptedJudgementsOf,
} from '@durable-jev/agent-core'
import { agentCard } from '@durable-jev/agent-transport'
import logistics from '@durable-jev/domain-logistics'
import { ScriptedJudge } from '@durable-jev/model-providers'
import { actorOf, createService, demoHeaderIdentity, HttpError } from '@durable-jev/service-kit'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { EventLog } from './event-log.js'
import { InvestigationClient } from './investigation-client.js'
import { type AgentStatus, coordinatorRoutes } from './routes.js'

type Endpoint = keyof typeof endpoints

class DeskInvestigations extends InvestigationClient {
  constructor(private readonly desk: InvestigationDesk) {
    super('http://desk.invalid', 'investigations')
  }

  override report(caseId: string, incident: unknown) {
    return this.desk.report(caseId, incident)
  }

  override ofCase(caseId: string) {
    return Promise.resolve(this.desk.ofCase(caseId))
  }

  override decide(
    investigationId: string,
    type: 'confirm' | 'reject',
    headers: Record<string, string>,
  ) {
    const actor = actorOf({ header: (name) => headers[name] })
    const result = this.desk.decide(investigationId, { type, actor })
    if (!result.ok) throw new HttpError(result.reason === 'NOT_FOUND' ? 404 : 409, result.message)
    return Promise.resolve(result)
  }
}

const domain = logistics
const catalog = loadCaseCatalog(domain)
const now = () => '2026-11-02T08:00:00.000Z'
const caseIds = [...catalog.keys()]
const [ready = ''] = caseIds

interface OpenTask {
  humanTaskId: string
  caseId: string
  requiredRole: string
  taskType: string
}

interface Reply {
  status: number
  body: unknown
}

/**
 * The coordinator's real routes behind a real HTTP server, over real agents of the logistics
 * domain, so a response is exactly what the console receives.
 */
describe('published API contract', () => {
  const local = createLocalAgents(domain, {
    judgeFor: (caseData) => new ScriptedJudge(scriptedJudgementsOf(catalog, caseData.caseId)),
    now,
  })
  const eventLog = EventLog.open(':memory:')
  const control = createServer((_request, response) => {
    response.setHeader('content-type', 'application/json')
    response.end('{"ok":true}')
  })
  let desk: InvestigationDesk
  let server: Server
  let base = ''

  const call = async (
    method: 'GET' | 'POST',
    path: string,
    init: { body?: unknown; role?: string } = {},
  ): Promise<Reply> => {
    const response = await fetch(`${base}/api${path}`, {
      method,
      headers: {
        ...(init.body === undefined ? {} : { 'content-type': 'application/json' }),
        ...(init.role ? { 'x-demo-role': init.role } : {}),
      },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    })
    return { status: response.status, body: await response.json() }
  }

  const covered = new Set<Endpoint>()

  const conforms = (endpoint: Endpoint, reply: Reply, status = 200) => {
    covered.add(endpoint)
    expect(reply.status, JSON.stringify(reply.body)).toBe(endpoints[endpoint].status ?? status)
    const parsed = endpoints[endpoint].response.safeParse(reply.body)
    expect(parsed.success, `${endpoint}: ${JSON.stringify(parsed.error?.issues)}`).toBe(true)
    expect(parsed.data, `${endpoint} sends a field its schema does not declare`).toEqual(reply.body)
  }

  const refused = (reply: Reply, status: number) => {
    expect(reply.status).toBe(status)
    const parsed = errorResponse.safeParse(reply.body)
    expect(parsed.success, JSON.stringify(reply.body)).toBe(true)
    expect(parsed.data).toEqual(reply.body)
  }

  const agentStatuses = (): AgentStatus[] =>
    [...local.agents.values()].map((agent) => ({
      agentId: agent.agentId,
      available: true,
      summary: agent.summary(),
      card: {
        name: agent.declaration.name,
        description: agent.declaration.description,
        url: 'http://localhost:4100',
      },
      responsibilities: agent.declaration.responsibilities,
      transport: 'native',
      a2aTasks: 0,
    }))

  const submitAll = async () => {
    for (const sample of catalog.values()) await local.orchestrator.submit(sample.data)
  }

  beforeAll(async () => {
    const owner = domain.investigations[0]?.owner ?? ''
    const opened = await local.agent(owner).openDesk({ storage: 'memory', now })
    if (!opened) throw new Error('the domain has no investigation desk')
    desk = opened
    await submitAll()
    for (const agent of local.agents.values())
      eventLog.append(agent.agentId, await agent.client.events())
    await new Promise<void>((resolve) => control.listen(0, resolve))
    const service = createService('coordinator-contract-test')
    service.app.use(
      '/api',
      coordinatorRoutes({
        identity: demoHeaderIdentity,
        domain,
        coordination: { runtime: local.coordinator.runtime, store: local.coordinator.store },
        orchestrator: local.orchestrator,
        catalog,
        rulePack: local.rulePack,
        investigations: new DeskInvestigations(desk),
        agentStatuses: () => Promise.resolve(agentStatuses()),
        agentCardOf: (agentId) => {
          const agent = local.agent(agentId)
          const summary = agent.summary()
          return Promise.resolve(
            agentCard(
              agent.declaration,
              'http://localhost:4100',
              summary.rulePackVersion,
              summary,
            ) as A2aAgentCard,
          )
        },
        controlUrl: `http://localhost:${(control.address() as AddressInfo).port}`,
        timeline: (caseId) => eventLog.timeline(caseId),
        now,
        recordOrder: () => undefined,
        resetDemo: async () => {
          await local.orchestrator.reset()
          await submitAll()
        },
        resetCase: async (caseId) => {
          await local.orchestrator.reset(caseId)
          const original = catalog.get(caseId)?.data
          if (original) await local.orchestrator.submit(original)
        },
      }),
    )
    server = await service.listen(0)
    base = `http://localhost:${(server.address() as AddressInfo).port}`
  })

  afterAll(async () => {
    await desk.close()
    server.close()
    control.close()
    local.close()
  })

  it('serves the lists and texts as declared', async () => {
    const [caseId = ''] = caseIds
    conforms('GET /cases', await call('GET', '/cases'))
    conforms('GET /cases/:caseId', await call('GET', `/cases/${caseId}`))
    conforms('GET /cases/:caseId/timeline', await call('GET', `/cases/${caseId}/timeline`))
    const served = await call('GET', '/domain')
    conforms('GET /domain', served)
    expect(served.body).toMatchObject({
      coordinatorId: 'order-coordination',
      agentIds: [
        'order-coordination',
        'cargo-assurance',
        'transport-planning',
        'commercial-control',
        'destination-compliance',
      ],
    })
    conforms('GET /entry-form', await call('GET', '/entry-form'))
    conforms('GET /tasks', await call('GET', '/tasks'))
    conforms('GET /policy', await call('GET', '/policy'))
    conforms('GET /rules', await call('GET', '/rules'))
    conforms('GET /agents', await call('GET', '/agents'))
  })

  it('serves an agent card the declared parts of which parse', async () => {
    const [agentId = ''] = local.agents.keys()
    const reply = await call('GET', `/agents/${agentId}/card`)
    covered.add('GET /agents/:agentId/card')
    expect(reply.status).toBe(200)
    expect(endpoints['GET /agents/:agentId/card'].response.safeParse(reply.body).success).toBe(true)
  })

  it('refuses with a body every client can read', async () => {
    refused(await call('GET', '/cases/missing'), 404)
    refused(await call('POST', '/cases/missing/reset'), 404)
    refused(await call('POST', '/cases', { body: { sampleId: 7 } }), 400)
    refused(await call('POST', `/cases/${caseIds[0]}/complete`), 401)
    refused(await call('POST', `/cases/${caseIds[0]}/complete`, { role: 'transportPlanner' }), 403)
    refused(
      await call('POST', '/tasks/missing/decision', {
        role: 'dispatcher',
        body: { type: 'approve' },
      }),
      404,
    )
    refused(await call('GET', '/tasks?role=nobody'), 400)
  })

  it('names the declared role labels in the refusal messages', async () => {
    const owner = domain.investigations[0]?.owner ?? ''
    const ownDesk = await local.agent(owner).openDesk({ storage: 'memory', now })
    const incidentCase = [...catalog.values()].find((sample) => sample.incidents.length > 0)
    const incident = incidentCase?.incidents[0]
    if (!ownDesk || !incidentCase || !incident) throw new Error('no incident case')
    const investigation = await ownDesk.report(incidentCase.caseId, incident.incident)
    await ownDesk.settled(investigation.investigationId)
    expect(
      ownDesk.decide(investigation.investigationId, {
        type: 'confirm',
        actor: { id: 'eve', role: 'dispatcher' },
      }),
    ).toMatchObject({
      ok: false,
      message: 'You need the Transport planner role to decide on this proposal.',
    })
    const refusal = await call('POST', `/cases/${caseIds[0]}/complete`, {
      role: 'transportPlanner',
    })
    expect(refusal.body).toMatchObject({ message: 'only the Dispatcher completes a case' })
    const tasks = (await call('GET', '/tasks')).body as OpenTask[]
    const operation = tasks.find((task) => task.taskType === 'OPERATION')
    if (!operation) throw new Error('an open operation task')
    const wrongRole = operation.requiredRole === 'dispatcher' ? 'warehouseOperator' : 'dispatcher'
    const taskRefusal = await call(
      'POST',
      `/tasks/${encodeURIComponent(operation.humanTaskId)}/decision`,
      {
        role: wrongRole,
        body: { type: 'complete', fields: {}, evidenceRefs: [] },
      },
    )
    expect(taskRefusal.status).toBe(422)
    expect(taskRefusal.body).toMatchObject({
      reason: 'UNAUTHORIZED',
      message: `You need the ${domain.presentation.roleLabels[operation.requiredRole]} role to work on this task.`,
    })
  })

  it('loads the case, refuses the dispatch until then and completes it', async () => {
    const caseId = ready
    const early = await call('POST', `/cases/${caseId}/complete`, { role: domain.completion.role })
    refused(early, 409)
    const tasks = (await call('GET', '/tasks')).body as OpenTask[]
    const loading = tasks.find((task) => task.caseId === caseId && task.taskType === 'OPERATION')
    expect(loading, 'an open operation task').toBeDefined()
    const path = `/tasks/${encodeURIComponent(loading?.humanTaskId ?? '')}/decision`
    const role = loading?.requiredRole
    const incomplete = { type: 'complete', fields: { loadScanId: 'SCAN-001' }, evidenceRefs: [] }
    refused(await call('POST', path, { role, body: incomplete }), 422)
    const complete = { ...incomplete, fields: { loadScanId: 'SCAN-001', sealNumber: 'SEAL-77' } }
    conforms('POST /tasks/:taskId/decision', await call('POST', path, { role, body: complete }))
    conforms(
      'POST /cases/:caseId/complete',
      await call('POST', `/cases/${caseId}/complete`, { role: domain.completion.role }),
    )
  })

  it('answers the scripted revision, the reset and the new case', async () => {
    const sample = [...catalog.values()].find((candidate) => candidate.revisions.length > 0)
    const caseId = sample?.caseId ?? ''
    expect(sample, 'a sample with a scripted revision').toBeDefined()
    conforms(
      'POST /cases/:caseId/revisions/:index',
      await call('POST', `/cases/${caseId}/revisions/0`),
    )
    refused(await call('POST', `/cases/${caseId}/revisions/9`), 404)
    conforms('POST /cases/:caseId/reset', await call('POST', `/cases/${caseId}/reset`))
    conforms(
      'POST /cases',
      await call('POST', '/cases', { body: { sampleId: caseId, entry: sample?.data } }),
    )
  })

  it('reports an incident, settles the investigation and decides its proposal', async () => {
    const sample = [...catalog.values()].find((candidate) => candidate.incidents.length > 0)
    const caseId = sample?.caseId ?? ''
    expect(sample, 'a sample with a scripted incident').toBeDefined()
    const started = await call('POST', `/cases/${caseId}/incidents/0`)
    conforms('POST /cases/:caseId/incidents/:index', started)
    const { investigationId } = started.body as { investigationId: string }
    await desk.settled(investigationId)
    conforms('GET /cases/:caseId', await call('GET', `/cases/${caseId}`))
    const role = domain.investigations[0]?.deciderRole
    const decision = `/investigations/${encodeURIComponent(investigationId)}/decision`
    conforms(
      'POST /investigations/:investigationId/decision',
      await call('POST', decision, { role, body: { type: 'confirm' } }),
    )
    refused(await call('POST', decision, { role, body: { type: 'confirm' } }), 409)
    refused(
      await call('POST', '/investigations/missing/decision', { role, body: { type: 'confirm' } }),
      404,
    )
  })

  it('controls the demo services and resets the demo', async () => {
    conforms('POST /demo/services/:name/:verb', await call('POST', '/demo/services/pricing/crash'))
    refused(await call('POST', '/demo/services/pricing/explode'), 400)
    conforms('POST /demo/reset', await call('POST', '/demo/reset'))
  })

  it('has answered every declared endpoint', () => {
    expect([...covered].sort()).toEqual(Object.keys(endpoints).sort())
  })
})
