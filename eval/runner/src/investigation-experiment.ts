import { cpSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  type Investigation,
  type InvestigationDesk,
  scriptedModelOf,
} from '@durable-jev/agent-core'
import { canonicalJson } from '@durable-jev/contracts'
import { scriptedRerouter } from '@durable-jev/domain-logistics'
import { actor, FaultLab, materials } from './faults/lab.js'
import { applyRevision } from './logistics/domain.js'

export interface InvestigationScenario {
  offers: 'original' | 'first-valid' | 'no-valid' | 'no-offers'
  strategy: 'first-valid' | 'check-all'
  storage: 'memory' | 'durable'
}

/** Both controllers are authored algorithms. This control inspects every offer before choosing. */
const exhaustiveRerouter: typeof scriptedRerouter = (results) => {
  const next = scriptedRerouter(results)
  if (!('call' in next) || next.call !== 'submit-investigation-result') return next
  const offers = results.find((item) => item.tool === 'search-capacity-offers')?.result as
    | { offerId: string }[]
    | undefined
  const checked = new Set(
    results
      .filter((item) => item.tool === 'check-plan')
      .map((item) => (item.result as { offerId: string }).offerId),
  )
  const untested = offers?.find((offer) => !checked.has(offer.offerId))
  return untested ? { call: 'check-plan', args: { offerId: untested.offerId } } : next
}

type ProposalView = { offerId: string; checks: { ruleId: string; status: string }[] }
type Offer = { offerId: string; priceCents: number }

/** A copy of the materials whose capacity offers the scenario changes; the originals stay untouched. */
function scenarioMaterials(directory: string, scenario: InvestigationScenario): string {
  if (scenario.offers === 'original') return materials
  const copy = join(directory, 'materials')
  if (existsSync(copy)) return copy
  cpSync(materials, copy, { recursive: true })
  const file = join(copy, 'mock-data/capacity-offers.json')
  const offers = (JSON.parse(readFileSync(file, 'utf8')) as Offer[]).flatMap((offer) => {
    if (scenario.offers === 'no-offers') return []
    if (offer.offerId !== 'OFF-FROST-0630') return [offer]
    if (scenario.offers === 'no-valid') return []
    return [
      { ...offer, priceCents: scenario.offers === 'first-valid' ? 350_000 : offer.priceCents },
    ]
  })
  writeFileSync(file, JSON.stringify(offers, null, 2))
  return copy
}

interface ToolAttempt {
  tool: string
  args: unknown
  blocked?: string
}

export interface InvestigationEvidence {
  status?: Investigation['status']
  offerId?: string
  checks?: { ruleId: string; status: string }[]
  escalation?: string
  resumeError?: string
  attempts: ToolAttempt[]
  completedTools: { tool: string; result: unknown }[]
  unchangedBeforeConfirmation: boolean
  proposalEvents: number
  confirmationEvents: number
  wrongRole?: string
  confirmation?: string
  repeatedConfirmation?: string
  caseRevision: number
  dispatched: boolean
}

export class InvestigationExperiment {
  readonly lab: FaultLab
  private desk?: InvestigationDesk
  private completedTools: InvestigationEvidence['completedTools'] = []

  constructor(
    private readonly directory: string,
    private readonly scenario: InvestigationScenario,
  ) {
    this.lab = new FaultLab('LOG-004', {
      dataDirectory: directory,
      materialsDirectory: scenarioMaterials(directory, scenario),
    })
  }

  async open(): Promise<void> {
    this.desk = await this.lab.openDesk({
      storage: this.scenario.storage === 'memory' ? 'memory' : join(this.directory, 'pi.sqlite'),
      model: scriptedModelOf({
        id: 'reroute',
        scripted: (results) => {
          this.completedTools = [...results]
          return this.scenario.strategy === 'first-valid'
            ? scriptedRerouter(results)
            : exhaustiveRerouter(results)
        },
      }),
    })
  }

  /** Exit before executing the first check/submit, after reads have checkpointed. */
  interruptAfterReads(onInterrupt: () => never): void {
    const store = this.lab.agents.agent('transport-planning').store
    const record = store.record.bind(store)
    store.record = (event) => {
      record(event)
      if (event.eventName !== 'investigation.tool_called') return
      const { tool } = event.payload as ToolAttempt
      if (tool === 'check-plan' || tool === 'submit-investigation-result') onInterrupt()
    }
  }

  async investigate(resume: boolean): Promise<string | undefined> {
    const desk = this.openDesk
    if (resume) desk.resumeInterrupted()
    else await desk.report(this.lab.caseId, { type: 'carrierCancelled', legId: 'LEG-1' })
    const investigation = desk.ofCase(this.lab.caseId)[0]
    if (!investigation) throw new Error('missing investigation')
    try {
      await desk.settled(investigation.investigationId)
      return undefined
    } catch (error) {
      return String(error)
    }
  }

  async evidence(original: string, resumeError?: string): Promise<InvestigationEvidence> {
    const investigation = this.openDesk.ofCase(this.lab.caseId)[0]
    const proposal = investigation?.proposal as ProposalView | undefined
    const evidence: InvestigationEvidence = {
      status: investigation?.status,
      offerId: proposal?.offerId,
      checks: proposal?.checks.map(({ ruleId, status }) => ({ ruleId, status })),
      escalation: investigation?.escalation,
      resumeError,
      attempts: this.events('investigation.tool_called') as ToolAttempt[],
      completedTools: this.completedTools,
      unchangedBeforeConfirmation: canonicalJson(this.lab.order) === original,
      proposalEvents: this.events('investigation.proposed').length,
      confirmationEvents: 0,
      caseRevision: this.lab.order.caseRevision,
      dispatched: Boolean((await this.lab.view()).record.completedAt),
    }
    if (investigation?.status === 'PROPOSED') {
      const id = investigation.investigationId
      const wrong = this.openDesk.decide(id, {
        type: 'confirm',
        actor: actor('wen', 'warehouseOperator'),
      })
      evidence.wrongRole = wrong.ok ? 'ACCEPTED' : wrong.reason
      const planner = { type: 'confirm', actor: actor('pat', 'transportPlanner') } as const
      const decision = this.openDesk.decide(id, planner)
      evidence.confirmation = decision.ok ? 'ACCEPTED' : decision.reason
      if (decision.ok && decision.patch) {
        await this.lab.submit(applyRevision(this.lab.order, decision.patch))
      }
      const repeat = this.openDesk.decide(id, planner)
      evidence.repeatedConfirmation = repeat.ok ? 'ACCEPTED' : repeat.reason
      evidence.caseRevision = this.lab.order.caseRevision
      evidence.confirmationEvents = this.events('investigation.confirmed').length
      evidence.dispatched = Boolean((await this.lab.view()).record.completedAt)
    }
    return evidence
  }

  async close(): Promise<void> {
    await this.desk?.close()
    this.lab.agents.close()
  }

  private get openDesk(): InvestigationDesk {
    if (!this.desk) throw new Error('investigation desk is not open')
    return this.desk
  }

  private events(name: string): unknown[] {
    return this.lab.agents
      .agent('transport-planning')
      .store.db.prepare<[string], { payload_json: string }>(
        'SELECT payload_json FROM outbox WHERE event_name = ? ORDER BY sequence',
      )
      .all(name)
      .map((row) => JSON.parse(row.payload_json))
  }
}
