import type { InvestigatorModel, RunBudget } from '@durable-jev/agent-harness'
import { type BusinessCase, type JudgeName, judgeNameSchema } from '@durable-jev/contracts'
import {
  type AgentDeclaration,
  type DomainDefinition,
  evaluatorRefs,
  type InvestigationDefinition,
  ruleConstraintsOf,
} from '@durable-jev/domain-contract'
import type { Judge } from '@durable-jev/model-providers'
import type { LeafEvaluator } from '@durable-jev/rule-engine'
import type { Migration } from '@durable-jev/store'
import { CaseStore } from '../adapters/case-store.js'
import { sqliteDurableExecution } from '../adapters/sqlite-durable-execution.js'
import { InvestigationDesk, investigatorModelOf } from '../investigation/investigation-desk.js'
import { investigationMigrations } from '../investigation/investigation-store.js'
import { type AgentSummary, agentSummary } from '../services/agent-summary.js'
import { CaseRuntime } from '../services/case-runtime.js'
import { LocalAgentClient } from '../services/local-agent-client.js'
import { applyRevision } from '../services/revision.js'
import { loadRulePack, type RulePack } from '../services/rule-pack.js'

export function agentDeclarationOf(domain: DomainDefinition, agentId: string): AgentDeclaration {
  const declaration = domain.agents.find((agent) => agent.id === agentId)
  if (!declaration) {
    const known = domain.agents.map((agent) => agent.id).join(', ')
    throw new Error(`domain ${domain.id} declares no agent ${agentId} (agents: ${known})`)
  }
  return declaration
}

export function domainRulePack(domain: DomainDefinition): RulePack {
  return loadRulePack(
    domain.materialsDirectory,
    new Set(domain.evaluators.flatMap(evaluatorRefs)),
    ruleConstraintsOf(domain),
    domain.rulePack,
  )
}

/** The id of the agent that owns the completion gate rule; it keeps the case record. */
export function coordinatorIdOf(
  domain: DomainDefinition,
  rulePack: RulePack = domainRulePack(domain),
): string {
  const owner = rulePack.ruleSet.rules.find(
    (rule) => rule.ruleId === domain.completion.gateRule,
  )?.owner
  if (!owner) throw new Error(`no agent owns the gate rule ${domain.completion.gateRule}`)
  return owner
}

function investigationsOf(domain: DomainDefinition, agentId: string): InvestigationDefinition[] {
  return domain.investigations.filter((investigation) => investigation.owner === agentId)
}

function agentMigrations(domain: DomainDefinition, agentId: string): Migration[] {
  const declaration = agentDeclarationOf(domain, agentId)
  return [
    ...(declaration.migrations ?? []),
    ...domain.evaluators
      .filter((evaluator) => evaluator.owner === agentId)
      .flatMap((evaluator) => evaluator.migrations ?? []),
    ...(investigationsOf(domain, agentId).length > 0 ? investigationMigrations : []),
  ]
}

export function reviseCase<Case extends BusinessCase>(
  domain: DomainDefinition,
  caseData: Case,
  patch: Record<string, unknown>,
): Case {
  return applyRevision(caseData, patch, (input) => domain.caseSchema.parse(input) as Case)
}

export interface AssembleAgentOptions {
  domain: DomainDefinition
  agentId: string
  /** The agent's SQLite file, or `:memory:`; ignored when `store` is given. */
  databasePath: string
  /** An open store to run on instead of opening `databasePath`; it needs the agent's migrations. */
  store?: CaseStore
  judgeFor(caseData: BusinessCase): Judge
  judges?: Partial<Record<JudgeName, (caseData: BusinessCase) => Judge>>
  now(): string
}

export interface AssembledAgent {
  agentId: string
  domain: DomainDefinition
  declaration: AgentDeclaration
  store: CaseStore
  runtime: CaseRuntime
  rulePack: RulePack
  client: LocalAgentClient
  summary(): AgentSummary
  openDesk(options: DeskOptions): Promise<InvestigationDesk | undefined>
  investigation?: InvestigationDefinition
}

export interface DeskOptions {
  /** Pi Durable storage file, or `memory`. */
  storage: string
  model?: InvestigatorModel
  budget?: Partial<RunBudget>
  now(): string
}

export function offlineJudges(
  standIn: (caseData: BusinessCase) => Judge,
): Record<JudgeName, (caseData: BusinessCase) => Judge> {
  return Object.fromEntries(judgeNameSchema.options.map((name) => [name, standIn])) as Record<
    JudgeName,
    (caseData: BusinessCase) => Judge
  >
}

function assertNamedJudgesProvided(
  rulePack: RulePack,
  agentId: string,
  judges: AssembleAgentOptions['judges'],
): void {
  for (const rule of rulePack.ruleSet.rules) {
    const name = rule.judgement?.judge
    if (rule.owner === agentId && name && !judges?.[name]) {
      throw new Error(`agent ${agentId} has no ${name} judge for rule ${rule.ruleId}`)
    }
  }
}

export function assembleAgent(options: AssembleAgentOptions): AssembledAgent {
  const { domain, agentId } = options
  const declaration = agentDeclarationOf(domain, agentId)
  const owned = investigationsOf(domain, agentId)
  if (owned.length > 1) {
    throw new Error(`agent ${agentId} owns ${owned.length} investigations; an agent hosts one`)
  }
  const { materialsDirectory } = domain
  const rulePack = domainRulePack(domain)
  assertNamedJudgesProvided(rulePack, agentId, options.judges)
  const store =
    options.store ??
    CaseStore.open(
      options.databasePath,
      (input) => domain.caseSchema.parse(input) as BusinessCase,
      agentMigrations(domain, agentId),
    )
  const codeEvaluators = new Map(
    domain.evaluators
      .filter((evaluator) => evaluator.owner === agentId)
      .flatMap((evaluator) => {
        const run = evaluator.create({
          db: store.db,
          durable: sqliteDurableExecution(store.db),
          materialsDirectory,
        }) as LeafEvaluator
        return evaluatorRefs(evaluator).map((ref): [string, LeafEvaluator] => [ref, run])
      }),
  )
  const runtime = new CaseRuntime({
    agentId,
    store,
    rulePack,
    codeEvaluators,
    judgeFor: options.judgeFor,
    ...(options.judges ? { judges: options.judges } : {}),
    factsOf: (caseData) => domain.factsOf(caseData, { materialsDirectory }),
    now: options.now,
    roleLabels: domain.presentation?.roleLabels,
  })
  const identity = { id: domain.id, version: domain.version }
  const investigation = owned[0]
  return {
    agentId,
    domain,
    declaration,
    store,
    runtime,
    rulePack,
    client: new LocalAgentClient(agentId, runtime, store),
    summary: () => agentSummary(agentId, rulePack, store, identity),
    investigation,
    openDesk: async (deskOptions) =>
      investigation
        ? InvestigationDesk.open({
            definition: investigation,
            tools: domain.tools,
            cases: store,
            roleLabels: domain.presentation.roleLabels,
            runtime,
            materialsDirectory,
            applyRevision: (caseData, patch) => reviseCase(domain, caseData, patch),
            storage: deskOptions.storage,
            model: deskOptions.model ?? investigatorModelOf(investigation),
            budget: deskOptions.budget,
            now: deskOptions.now,
          })
        : undefined,
  }
}
