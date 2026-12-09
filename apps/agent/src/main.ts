import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  assembleAgent,
  domainIdsOf,
  loadCaseCatalog,
  loadDomains,
  offlineJudges,
  scriptedJudgementsOf,
} from '@durable-jev/agent-core'
import { a2aRoutes, agentCard, agentRouter } from '@durable-jev/agent-transport'
import { JevJudge, type Judge, ScriptedJudge } from '@durable-jev/model-providers'
import { createService } from '@durable-jev/service-kit'
import { investigationRoutes } from './investigation-routes.js'

const repositoryRoot = fileURLToPath(new URL('../../../', import.meta.url))
const agentId = process.env.AGENT_ID ?? ''
const dataDirectory = process.env.DATA_DIR ?? join(repositoryRoot, 'var/data')
const port = Number(process.env.PORT)
const now = () => new Date().toISOString()

const domains = await loadDomains(domainIdsOf(process.env.DOMAINS), (name) => import(name))
const domain = domains.find((candidate) =>
  candidate.agents.some((declared) => declared.id === agentId),
)
if (!domain) {
  throw new Error(
    `AGENT_ID ${agentId} is no agent of the domains ${domains.map((loaded) => loaded.id)}`,
  )
}

const catalog = loadCaseCatalog(domain)
const liveJudge: Judge | undefined = process.env.MODEL_MODE === 'live' ? new JevJudge() : undefined
const scriptedJudgeFor = (caseData: { caseId: string }): Judge =>
  new ScriptedJudge(scriptedJudgementsOf(catalog, caseData.caseId))
const agent = assembleAgent({
  domain,
  agentId,
  databasePath: join(dataDirectory, `${agentId}.sqlite`),
  judgeFor: (caseData) => liveJudge ?? scriptedJudgeFor(caseData),
  judges: liveJudge ? { jev: () => liveJudge } : offlineJudges(scriptedJudgeFor),
  now,
})

const service = createService(agentId)
service.app.use('/agent', agentRouter(agent.client, agent.summary))
const cardSummary = agent.summary()
service.app.use(
  a2aRoutes(
    agent.client,
    agentCard(
      agent.declaration,
      `http://localhost:${port}`,
      cardSummary.rulePackVersion,
      cardSummary,
    ),
  ),
)
const desk = await agent.openDesk({
  storage: join(dataDirectory, `${agentId}.investigations.sqlite`),
  now,
})
if (desk) {
  service.app.use('/agent/investigations', investigationRoutes(desk))
  desk.resumeInterrupted()
}
await service.listen(port)
