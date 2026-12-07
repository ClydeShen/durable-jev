import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { agentSummary, CaseStore, LocalAgentClient } from '@durable-jev/agent-core'
import { a2aRoutes, agentCard, agentRouter } from '@durable-jev/agent-transport'
import { shipmentSchema } from '@durable-jev/contracts'
import {
  agentMigrations,
  agentProfiles,
  createLogisticsRuntime,
  loadCaseCatalog,
  logisticsAgentIdSchema,
  RerouteDesk,
  rerouterModel,
  scriptedJudgementsOf,
} from '@durable-jev/logistics'
import { JevJudge, type Judge, ScriptedJudge } from '@durable-jev/model-providers'
import { createService } from '@durable-jev/service-kit'
import { investigationRoutes } from './investigation-routes.js'

const repositoryRoot = fileURLToPath(new URL('../../../', import.meta.url))
const agentId = logisticsAgentIdSchema.parse(process.env.AGENT_ID)
const materials = process.env.MATERIALS_DIR ?? join(repositoryRoot, 'eval/materials')
const dataDirectory = process.env.DATA_DIR ?? join(repositoryRoot, 'var/data')
const port = Number(process.env.PORT)

const catalog = loadCaseCatalog(join(materials, 'cases'))
const store = CaseStore.open(
  join(dataDirectory, `${agentId}.sqlite`),
  shipmentSchema.parse,
  agentMigrations(agentId),
)
const liveJudge: Judge | undefined = process.env.MODEL_MODE === 'live' ? new JevJudge() : undefined
const { runtime, rulePack, reference } = createLogisticsRuntime({
  agentId,
  materialsDirectory: materials,
  store,
  judgeFor: (shipment) =>
    liveJudge ?? new ScriptedJudge(scriptedJudgementsOf(catalog, shipment.caseId)),
  now: () => new Date().toISOString(),
})

const service = createService(agentId)
const client = new LocalAgentClient(agentId, runtime, store)
/** Until logistics is a `defineDomain` package, the domain's version is its package version. */
const logisticsVersion = (
  JSON.parse(readFileSync(join(repositoryRoot, 'packages/logistics/package.json'), 'utf8')) as {
    version: string
  }
).version
const summary = () =>
  agentSummary(agentId, rulePack, store, { id: 'logistics', version: logisticsVersion })
service.app.use('/agent', agentRouter(client, summary))
service.app.use(
  a2aRoutes(
    client,
    agentCard(
      agentProfiles[agentId],
      `http://localhost:${port}`,
      summary().rulePackVersion,
      summary(),
    ),
  ),
)
if (agentId === 'transport-planning') {
  const desk = await RerouteDesk.open({
    cases: store,
    runtime,
    rulePack,
    reference,
    storage: join(dataDirectory, `${agentId}.investigations.sqlite`),
    model: rerouterModel(),
    now: () => new Date().toISOString(),
  })
  service.app.use('/agent/investigations', investigationRoutes(desk))
  desk.resumeInterrupted()
}
await service.listen(port)
