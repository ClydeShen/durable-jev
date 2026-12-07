import type { InvestigatorModel, RunBudget } from '@durable-jev/agent-harness'
import type { BusinessCase } from '@durable-jev/contracts'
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

/** The agent a domain declares under this id; throws listing the declared ids otherwise. */
export function agentDeclarationOf(domain: DomainDefinition, agentId: string): AgentDeclaration {
  const declaration = domain.agents.find((agent) => agent.id === agentId)
  if (!declaration) {
    const known = domain.agents.map((agent) => agent.id).join(', ')
    throw new Error(`domain ${domain.id} declares no agent ${agentId} (agents: ${known})`)
  }
  return declaration
}

/** The rule pack of a domain, validated against the vocabulary and agents the domain declares. */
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

/** The investigations an agent owns. */
function investigationsOf(domain: DomainDefinition, agentId: string): InvestigationDefinition[] {
  return domain.investigations.filter((investigation) => investigation.owner === agentId)
}

/**
 * What an agent's store needs: the agent's own migrations, those of the evaluators it owns, and
 * the investigations table when it owns an investigation.
 */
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

/** Applies a merge patch to a case of the domain and validates the result with its schema. */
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
  now(): string
}

/** One running agent of a domain: its store, runtime, rule pack and transport client. */
export interface AssembledAgent {
  agentId: string
  domain: DomainDefinition
  declaration: AgentDeclaration
  store: CaseStore
  runtime: CaseRuntime
  rulePack: RulePack
  client: LocalAgentClient
  summary(): AgentSummary
  /** Opens the investigation desk of the investigation this agent owns; none when it owns none. */
  openDesk(options: DeskOptions): Promise<InvestigationDesk | undefined>
  /** The investigation the agent owns, when it owns one. */
  investigation?: InvestigationDefinition
}

export interface DeskOptions {
  /** Pi Durable storage file, or `memory`. */
  storage: string
  /** The model; the live one with `MODEL_MODE=live`, otherwise the investigation's scripted one. */
  model?: InvestigatorModel
  budget?: Partial<RunBudget>
  now(): string
}

/**
 * Starts an agent of a domain: opens its store with the migrations it needs, creates the code
 * evaluators it owns, builds facts with the domain's `factsOf` and loads the rule pack with the
 * domain's constraints. An agent owns at most one investigation.
 */
export function assembleAgent(options: AssembleAgentOptions): AssembledAgent {
  const { domain, agentId } = options
  const declaration = agentDeclarationOf(domain, agentId)
  const owned = investigationsOf(domain, agentId)
  if (owned.length > 1) {
    throw new Error(`agent ${agentId} owns ${owned.length} investigations; an agent hosts one`)
  }
  const store =
    options.store ??
    CaseStore.open(
      options.databasePath,
      (input) => domain.caseSchema.parse(input) as BusinessCase,
      agentMigrations(domain, agentId),
    )
  const { materialsDirectory } = domain
  const rulePack = domainRulePack(domain)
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
    factsOf: (caseData) => domain.factsOf(caseData, { materialsDirectory }),
    now: options.now,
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
