import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  type CaseView,
  completeCase,
  InvestigationDesk,
  type InvestigationDeskOptions,
  scriptedModelOf,
} from '@durable-jev/agent-core'
import type { HumanTask, Role, Shipment } from '@durable-jev/contracts'
import type { HumanAction } from '@durable-jev/human-tasks'
import {
  applyRevision,
  type CaseFile,
  caseEventKey,
  createLocalLogisticsAgents,
  type LocalLogisticsAgents,
  loadCaseCatalog,
  logisticsCompletion,
  logisticsTools,
  reroute,
} from '@durable-jev/logistics'
import { type Judge, ScriptedJudge } from '@durable-jev/model-providers'

const repositoryRoot = fileURLToPath(new URL('../../../../', import.meta.url))
export const materials = join(repositoryRoot, 'domains/logistics/materials')
const catalog = loadCaseCatalog(join(materials, 'cases'))

export function caseFile(caseId: string): CaseFile {
  const file = catalog.get(caseId)
  if (!file) throw new Error(`no case ${caseId}`)
  return file
}

export const actor = (id: string, role: Role) => ({ id, role })

export interface LabOptions {
  dataDirectory?: string
  materialsDirectory?: string
  judgeFor?(shipment: Shipment): Judge
}

/** The five agents of one demo case, in process, with a controllable clock. */
export class FaultLab {
  clock = Date.parse('2026-10-30T08:00:00Z')
  readonly agents: LocalLogisticsAgents
  private readonly materialsDirectory: string

  constructor(
    readonly caseId: string,
    options: LabOptions = {},
  ) {
    this.materialsDirectory = options.materialsDirectory ?? materials
    this.agents = createLocalLogisticsAgents({
      materialsDirectory: this.materialsDirectory,
      dataDirectory: options.dataDirectory,
      judgeFor: options.judgeFor ?? (() => new ScriptedJudge(caseFile(caseId).scriptedJudgements)),
      now: () => this.now(),
    })
  }

  now = () => new Date(this.clock).toISOString()

  get shipment(): Shipment {
    const shipment = this.agents.coordination.store.caseRecord(this.caseId)?.data
    return shipment ?? caseFile(this.caseId).shipment
  }

  submit(shipment: Shipment = caseFile(this.caseId).shipment) {
    return this.agents.orchestrator.submit(shipment)
  }

  view(): Promise<CaseView> {
    return this.agents.view(this.caseId)
  }

  async status(key: string) {
    const { outcomes } = await this.view()
    return outcomes.find((outcome) => caseEventKey(outcome.ruleId, outcome.scope) === key)?.status
  }

  async openTask(key: string): Promise<HumanTask | undefined> {
    return (await this.view()).tasks.find(
      (task) => task.status === 'OPEN' && caseEventKey(task.ruleId, task.scope) === key,
    )
  }

  async decide(task: HumanTask, action: HumanAction) {
    return this.agents.orchestrator.decide(task.humanTaskId, action)
  }

  async approve(key: string, approver: { id: string; role: Role }) {
    const task = await this.openTask(key)
    if (!task) throw new Error(`no open task ${key}`)
    return this.decide(task, { type: 'approve', actor: approver })
  }

  dispatch(dispatcher = actor('dee', 'dispatcher')): ReturnType<typeof completeCase> {
    return completeCase(
      this.agents.orchestrator,
      this.agents.coordination.store,
      logisticsCompletion,
      this.caseId,
      dispatcher,
      this.now,
    )
  }

  openDesk(options: Partial<InvestigationDeskOptions<Shipment>> = {}) {
    return InvestigationDesk.open<Shipment>({
      definition: reroute,
      tools: logisticsTools,
      cases: this.agents.transport.store,
      runtime: this.agents.transport.runtime,
      materialsDirectory: this.materialsDirectory,
      applyRevision,
      storage: 'memory',
      model: scriptedModelOf(reroute),
      now: this.now,
      ...options,
    })
  }
}
