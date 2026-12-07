import { join } from 'node:path'
import {
  type CaseView,
  type DeskOptions,
  type InvestigationDesk,
  type LocalAgents,
  scriptedModelOf,
} from '@durable-jev/agent-core'
import type { HumanTask, Role } from '@durable-jev/contracts'
import {
  type CaseFile,
  caseEventKey,
  loadCaseCatalog,
  type Order,
} from '@durable-jev/domain-logistics'
import type { HumanAction } from '@durable-jev/human-tasks'
import { type Judge, ScriptedJudge } from '@durable-jev/model-providers'
import { createLogisticsAgents, domain, materials } from '../logistics/domain.js'

export { materials }

const catalog = loadCaseCatalog(join(materials, 'cases'))
const found = domain.investigations.find((investigation) => investigation.id === 'reroute')
if (!found) throw new Error('the logistics domain declares no reroute investigation')
const reroute = found

export function caseFile(caseId: string): CaseFile {
  const file = catalog.get(caseId)
  if (!file) throw new Error(`no case ${caseId}`)
  return file
}

export const actor = (id: string, role: Role) => ({ id, role })

export interface LabOptions {
  dataDirectory?: string
  materialsDirectory?: string
  judgeFor?(order: Order): Judge
}

/** The five agents of one demo case, in process, with a controllable clock. */
export class FaultLab {
  clock = Date.parse('2026-10-30T08:00:00Z')
  readonly agents: LocalAgents

  constructor(
    readonly caseId: string,
    options: LabOptions = {},
  ) {
    this.agents = createLogisticsAgents({
      materialsDirectory: options.materialsDirectory,
      dataDirectory: options.dataDirectory,
      judgeFor: options.judgeFor ?? (() => new ScriptedJudge(caseFile(caseId).scriptedJudgements)),
      now: () => this.now(),
    })
  }

  now = () => new Date(this.clock).toISOString()

  get order(): Order {
    const order = this.agents.coordinator.store.caseRecord(this.caseId)?.data as Order | undefined
    return order ?? caseFile(this.caseId).order
  }

  submit(order: Order = caseFile(this.caseId).order) {
    return this.agents.orchestrator.submit(order)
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

  dispatch(dispatcher = actor('dee', 'dispatcher')) {
    return this.agents.complete(this.caseId, dispatcher)
  }

  async openDesk(options: Partial<DeskOptions> = {}): Promise<InvestigationDesk> {
    const desk = await this.agents.agent('transport-planning').openDesk({
      storage: 'memory',
      model: scriptedModelOf(reroute),
      now: this.now,
      ...options,
    })
    if (!desk) throw new Error('transport-planning owns no investigation')
    return desk
  }
}
