import {
  DurableInvestigator,
  defineInvestigationTool,
  type InvestigationTool,
  type InvestigatorModel,
  jsonSchemaParameters,
  liveInvestigatorModel,
  type RunBudget,
  type RunOutcome,
  type ScriptedStep,
} from '@durable-jev/agent-harness'
import type { BusinessCase } from '@durable-jev/contracts'
import type {
  InvestigationDefinition,
  JsonMergePatch,
  ToolDefinition,
} from '@durable-jev/domain-contract'
import type { CaseStore } from '../adapters/case-store.js'
import { sqliteDurableExecution } from '../adapters/sqlite-durable-execution.js'
import type { CaseRuntime } from '../services/case-runtime.js'
import {
  parseInvestigationResult,
  renderActivity,
  resultActivity,
  resultToolContract,
} from './investigation-result.js'
import { type Investigation, InvestigationStore } from './investigation-store.js'
import { investigationTools, type ToolRuntimeOptions, toolCallContext } from './tool-runtime.js'

export interface InvestigationDeskOptions<Case extends BusinessCase> {
  definition: InvestigationDefinition<Case>
  /** Every tool of the domain; the desk offers the ones the definition lists. */
  tools: readonly ToolDefinition<Case>[]
  cases: CaseStore<Case>
  runtime: CaseRuntime<Case>
  materialsDirectory: string
  /** Applies a merge patch to case data; the core's revision step. */
  applyRevision(caseData: Case, patch: JsonMergePatch): Case
  /** Pi Durable storage file, or `memory`. */
  storage: string
  model: InvestigatorModel
  budget?: Partial<RunBudget>
  now(): string
}

export type ProposalDecision = {
  type: 'confirm' | 'reject'
  actor: { id: string; role: string }
}

export type DecisionResult =
  | { ok: true; investigation: Investigation; patch?: JsonMergePatch }
  | {
      ok: false
      reason: 'NOT_FOUND' | 'ROLE_NOT_ALLOWED' | 'NOT_PROPOSED' | 'STALE'
      message: string
    }

/** The model that stands in for a live one: the investigation's `scripted` function. */
export function scriptedModelOf(
  definition: Pick<InvestigationDefinition, 'id' | 'scripted'>,
): InvestigatorModel {
  const { scripted } = definition
  if (!scripted) throw new Error(`investigation ${definition.id} declares no scripted model`)
  return { kind: 'scripted', next: (results) => scripted(results) as ScriptedStep }
}

/** The live model with `MODEL_MODE=live`, otherwise the investigation's scripted model. */
export function investigatorModelOf(
  definition: Pick<InvestigationDefinition, 'id' | 'scripted'>,
  env: NodeJS.ProcessEnv = process.env,
): InvestigatorModel {
  return env.MODEL_MODE === 'live' ? liveInvestigatorModel(env) : scriptedModelOf(definition)
}

function escalationReason(outcome: RunOutcome): string {
  if (outcome.status === 'timedOut') return 'the helper ran out of time'
  if (outcome.status === 'unanswered') return `the helper stopped: ${outcome.reason}`
  return 'the helper finished without submitting a result'
}

/**
 * An agent's investigation desk: starts one investigation per case revision for an incident,
 * keeps its result, and turns a confirmed proposal into the revision the domain declares. The
 * core supplies the result tool; the definition supplies everything else.
 */
export class InvestigationDesk<Case extends BusinessCase = BusinessCase> {
  private readonly runs = new Map<string, Promise<Investigation>>()

  private constructor(
    private readonly options: InvestigationDeskOptions<Case>,
    private readonly investigations: InvestigationStore,
    private readonly investigator: DurableInvestigator<Investigation>,
  ) {}

  static async open<Data extends BusinessCase>(
    options: InvestigationDeskOptions<Data>,
  ): Promise<InvestigationDesk<Data>> {
    const { definition, cases } = options
    const investigations = new InvestigationStore(cases.db)
    const record = (investigation: Investigation, eventName: string, payload = {}) =>
      cases.record({
        caseId: investigation.caseId,
        eventName,
        payload: { investigationId: investigation.investigationId, ...payload },
      })
    const settle = (investigation: Investigation) => {
      investigations.put(investigation)
      record(investigation, `investigation.${investigation.status.toLowerCase()}`, {
        proposal: investigation.proposal,
        escalation: investigation.escalation,
      })
    }
    const offered = options.tools.filter((tool) => definition.tools.includes(tool.id))
    const activities = new Map(offered.map((tool) => [tool.id, tool.activity]))
    const toolOptions: ToolRuntimeOptions<Data> = {
      tools: offered,
      db: cases.db,
      durable: sqliteDurableExecution(cases.db),
      cases,
      materialsDirectory: options.materialsDirectory,
      trial: (caseData, patch) => options.runtime.whatIf(options.applyRevision(caseData, patch)),
    }
    const activityOf = (tool: string, args: unknown) => {
      if (tool === resultToolContract(definition).name) return resultActivity(definition, args)
      const sentence = activities.get(tool)
      return sentence === undefined ? undefined : renderActivity(sentence, args)
    }
    const investigator = await DurableInvestigator.open<Investigation>({
      storage: options.storage,
      instructions: definition.instructions,
      tools: [
        ...investigationTools(toolOptions),
        resultTool(options, toolOptions, investigations, settle),
      ],
      scopeOf: (conversationId) => investigations.byConversation(conversationId),
      model: options.model,
      budget: options.budget,
      onToolCall: ({ scope, tool, args, blocked, callId, rejectionCode }) =>
        record(scope, 'investigation.tool_called', {
          tool,
          args,
          blocked,
          callId,
          rejectionCode,
          activity: blocked === undefined ? activityOf(tool, args) : undefined,
        }),
    })
    return new InvestigationDesk(options, investigations, investigator)
  }

  /** Starts the helper for an incident; one investigation per case revision. */
  async report(caseId: string, incident: unknown): Promise<Investigation> {
    const { cases, definition } = this.options
    const caseData = cases.caseRecord(caseId)?.data
    if (!caseData) throw new Error(`case ${caseId} does not exist`)
    const investigationId = `${caseId}/INV-r${caseData.caseRevision}`
    const existing = this.investigations.get(investigationId)
    if (existing) return existing
    const investigation: Investigation = {
      investigationId,
      caseId,
      caseRevision: caseData.caseRevision,
      conversationId: await this.investigator.begin(),
      incident: definition.incident.parse(incident) as object,
      status: 'RUNNING',
      startedAt: this.options.now(),
    }
    this.investigations.put(investigation)
    cases.record({
      caseId,
      eventName: 'investigation.started',
      payload: { investigationId, incident: investigation.incident },
    })
    this.start(investigation)
    return investigation
  }

  /** Continues investigations a crash interrupted, from their last checkpoint. */
  resumeInterrupted(): void {
    for (const investigation of this.investigations.running()) this.start(investigation)
  }

  /** Resolves when the helper has finished this investigation. */
  settled(investigationId: string): Promise<Investigation | undefined> {
    return (
      this.runs.get(investigationId) ?? Promise.resolve(this.investigations.get(investigationId))
    )
  }

  ofCase(caseId: string): Investigation[] {
    return this.investigations.ofCase(caseId)
  }

  decide(investigationId: string, decision: ProposalDecision): DecisionResult {
    const { definition, cases } = this.options
    const investigation = this.investigations.get(investigationId)
    if (!investigation) {
      return { ok: false, reason: 'NOT_FOUND', message: `no investigation ${investigationId}` }
    }
    if (decision.actor.role !== definition.deciderRole) {
      return {
        ok: false,
        reason: 'ROLE_NOT_ALLOWED',
        message: `only ${definition.deciderRole} can decide on a proposal`,
      }
    }
    if (investigation.status !== 'PROPOSED' || !investigation.proposal) {
      return {
        ok: false,
        reason: 'NOT_PROPOSED',
        message: `investigation is ${investigation.status}`,
      }
    }
    const caseData = cases.caseRecord(investigation.caseId)?.data
    if (caseData?.caseRevision !== investigation.caseRevision) {
      this.finish(investigation, 'STALE', decision)
      return {
        ok: false,
        reason: 'STALE',
        message: `the case moved on from revision ${investigation.caseRevision}`,
      }
    }
    if (decision.type === 'reject') {
      return { ok: true, investigation: this.finish(investigation, 'REJECTED', decision) }
    }
    const patch = definition.revisionOf(
      caseData,
      definition.proposal.parse(investigation.proposal),
      {
        incident: investigation.incident,
        materialsDirectory: this.options.materialsDirectory,
      },
    )
    return { ok: true, investigation: this.finish(investigation, 'CONFIRMED', decision), patch }
  }

  close(): Promise<void> {
    return this.investigator.close()
  }

  private finish(
    investigation: Investigation,
    status: 'CONFIRMED' | 'REJECTED' | 'STALE',
    decision: ProposalDecision,
  ): Investigation {
    const decided: Investigation = {
      ...investigation,
      status,
      decidedBy: { ...decision.actor, at: this.options.now() },
    }
    this.investigations.put(decided)
    this.options.cases.record({
      caseId: investigation.caseId,
      eventName: `investigation.${status.toLowerCase()}`,
      payload: { investigationId: investigation.investigationId, decidedBy: decided.decidedBy },
    })
    return decided
  }

  private start(investigation: Investigation) {
    const { investigationId, conversationId, caseId, incident } = investigation
    const run = this.investigator
      .run(conversationId, investigationId, this.options.definition.task, { caseId, incident })
      .then((outcome) => {
        const current = this.investigations.get(investigationId) ?? investigation
        if (current.status !== 'RUNNING') return current
        const escalation = escalationReason(outcome)
        const escalated: Investigation = { ...current, status: 'ESCALATED', escalation }
        this.investigations.put(escalated)
        this.options.cases.record({
          caseId,
          eventName: 'investigation.escalated',
          payload: { investigationId, escalation },
        })
        return escalated
      })
      .finally(() => this.runs.delete(investigationId))
    this.runs.set(investigationId, run)
  }
}

function resultTool<Case extends BusinessCase>(
  options: InvestigationDeskOptions<Case>,
  toolOptions: ToolRuntimeOptions<Case>,
  investigations: InvestigationStore,
  settle: (investigation: Investigation) => void,
): InvestigationTool<Investigation> {
  const { definition } = options
  const contract = resultToolContract(definition)
  return defineInvestigationTool({
    name: contract.name,
    description: contract.description,
    parameters: jsonSchemaParameters(contract.inputSchema),
    execute: async (args, scope: Investigation) => {
      const result = parseInvestigationResult(definition, args)
      const investigation = investigations.get(scope.investigationId) ?? scope
      if (investigation.status !== 'RUNNING') {
        return { recorded: false, status: investigation.status }
      }
      if (result.decision === 'escalate') {
        settle({ ...investigation, status: 'ESCALATED', escalation: result.rationale })
        return { recorded: true, status: 'ESCALATED' }
      }
      const acceptance = (await definition.accepts?.(
        result.proposal,
        toolCallContext(toolOptions, investigation),
        { materialsDirectory: options.materialsDirectory },
      )) ?? { ok: true as const }
      if (!acceptance.ok) return { recorded: false, error: acceptance.reason }
      settle({
        ...investigation,
        status: 'PROPOSED',
        proposal: {
          ...(result.proposal as Record<string, unknown>),
          ...acceptance.details,
          rationale: result.rationale,
        },
      })
      return { recorded: true, status: 'PROPOSED' }
    },
  })
}
