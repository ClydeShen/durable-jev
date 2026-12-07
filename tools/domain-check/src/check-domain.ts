import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import {
  CaseOrchestrator,
  CaseRuntime,
  CaseStore,
  LocalAgentClient,
  loadRulePack,
  sqliteDurableExecution,
} from '@durable-jev/agent-core'
import type { BusinessCase } from '@durable-jev/contracts'
import {
  type DomainDefinition,
  type DomainIssue,
  validateDomain,
} from '@durable-jev/domain-contract'
import { ScriptedJudge, type ScriptedJudgement } from '@durable-jev/model-providers'

/** What running one case file showed: its rule results by status, or why it could not run. */
interface CaseReport {
  file: string
  /** Number of rule results per status, after the agents settled. */
  counts: Record<string, number>
  /** Set when the run threw; the case fails. */
  error?: string
  /** True when a rule result is `ERROR` or the run threw. */
  failed: boolean
}

/** The result of checking one domain folder. `ok` decides the exit code. */
export interface DomainCheckReport {
  directory: string
  domainId?: string
  /** Set when the domain's entry could not be loaded; nothing else is checked then. */
  loadError?: string
  issues: DomainIssue[]
  /** Empty when the domain is invalid: cases run only against a valid domain. */
  cases: CaseReport[]
  ok: boolean
}

/** Loads the domain defined in a folder; replaceable so tests can load source files. */
export type DomainLoader = (directory: string) => Promise<DomainDefinition>

function entryOf(directory: string): string {
  const manifest = JSON.parse(readFileSync(join(directory, 'package.json'), 'utf8')) as {
    exports?: string | { '.': string | { default?: string } }
    main?: string
  }
  const root = typeof manifest.exports === 'object' ? manifest.exports['.'] : manifest.exports
  const entry = typeof root === 'object' ? root.default : root
  return entry ?? manifest.main ?? 'dist/index.js'
}

/** Imports the default export of the domain package's built entry (`defineDomain`'s result). */
export const loadBuiltDomain: DomainLoader = async (directory) => {
  const entry = resolve(directory, entryOf(directory))
  if (!existsSync(entry)) {
    throw new Error(`built entry ${entry} does not exist; run pnpm build`)
  }
  const loaded = (await import(pathToFileURL(entry).href)) as { default?: DomainDefinition }
  if (!loaded.default || typeof loaded.default.id !== 'string') {
    throw new Error(`${entry} has no default export made by defineDomain`)
  }
  return loaded.default
}

/** The `evaluation.ref` values that select an evaluator: its id and its `materialRefs`. */
const refsOf = (evaluator: DomainDefinition['evaluators'][number]): string[] => [
  evaluator.id,
  ...(evaluator.materialRefs ?? []),
]

function caseFileNames(definition: DomainDefinition): string[] {
  const directory = join(definition.materialsDirectory, definition.cases.directory ?? 'cases')
  return readdirSync(directory)
    .filter((name) => name.endsWith('.json'))
    .sort()
}

/** Submits one case to in-memory agents, one per declared agent, and counts the rule results. */
async function runCase(definition: DomainDefinition, name: string): Promise<CaseReport> {
  const file = `${definition.cases.directory ?? 'cases'}/${name}`
  const { materialsDirectory, vocabulary } = definition
  const stores: CaseStore[] = []
  try {
    const { data, scriptedJudgements = [] } = definition.cases.read(
      JSON.parse(readFileSync(join(materialsDirectory, file), 'utf8')),
    )
    const parse = definition.caseSchema.parse as (input: unknown) => BusinessCase
    const rulePack = loadRulePack(
      materialsDirectory,
      new Set(definition.evaluators.flatMap(refsOf)),
      {
        rootScope: vocabulary.rootScope,
        ...(vocabulary.classification ? { classification: vocabulary.classification } : {}),
      },
    )
    const clients = definition.agents.map((agent) => {
      const owned = definition.evaluators.filter((evaluator) => evaluator.owner === agent.id)
      const store = CaseStore.open(':memory:', parse, [
        ...(agent.migrations ?? []),
        ...owned.flatMap((evaluator) => evaluator.migrations ?? []),
      ])
      stores.push(store)
      const runtime = new CaseRuntime({
        agentId: agent.id,
        store,
        rulePack,
        codeEvaluators: new Map(
          owned.flatMap((evaluator) => {
            const run = evaluator.create({
              db: store.db,
              durable: sqliteDurableExecution(store.db),
              materialsDirectory,
            })
            return refsOf(evaluator).map((ref): [string, typeof run] => [ref, run])
          }),
        ),
        judgeFor: () => new ScriptedJudge(scriptedJudgements as ScriptedJudgement[]),
        factsOf: (caseData) => definition.factsOf(caseData, { materialsDirectory }),
        now: () => new Date().toISOString(),
      })
      return new LocalAgentClient(agent.id, runtime, store)
    })
    const first = stores[0]
    const orchestrator = new CaseOrchestrator(
      clients,
      rulePack.ruleSet,
      (caseId) => first?.caseRecord(caseId)?.data,
    )
    const state = await orchestrator.submit(parse(data))
    const counts: Record<string, number> = {}
    for (const outcome of state.outcomes) counts[outcome.status] = (counts[outcome.status] ?? 0) + 1
    return { file, counts, failed: (counts.ERROR ?? 0) > 0 }
  } catch (error) {
    return {
      file,
      counts: {},
      error: error instanceof Error ? error.message : String(error),
      failed: true,
    }
  } finally {
    for (const store of stores) store.db.close()
  }
}

/**
 * Checks the domain in a folder: loads it, runs `validateDomain` with the folder, and, when it is
 * valid, runs every case file through in-memory agents with a scripted judge. A case fails when a
 * rule result is `ERROR` or the run throws. Never throws; a failure to load is in the report.
 */
export async function checkDomain(
  directory: string,
  load: DomainLoader = loadBuiltDomain,
): Promise<DomainCheckReport> {
  let definition: DomainDefinition
  try {
    definition = await load(directory)
  } catch (error) {
    const loadError = error instanceof Error ? error.message : String(error)
    return { directory, loadError, issues: [], cases: [], ok: false }
  }
  const { issues } = validateDomain(definition, { domainDirectory: directory })
  const cases: CaseReport[] = []
  if (issues.length === 0) {
    for (const name of caseFileNames(definition)) cases.push(await runCase(definition, name))
  }
  return {
    directory,
    domainId: definition.id,
    issues,
    cases,
    ok: issues.length === 0 && cases.every((report) => !report.failed),
  }
}

/** The report as lines: one per issue, one per case, then the exit code. */
export function formatReport(report: DomainCheckReport): string {
  const lines = [`domain ${report.domainId ?? '(not loaded)'} in ${report.directory}`]
  if (report.loadError) lines.push(`LOAD ${report.loadError}`)
  for (const issue of report.issues) {
    const valid = issue.validValues ? ` (valid: ${issue.validValues.join(', ')})` : ''
    const rule = issue.ruleId ? ` rule ${issue.ruleId}` : ''
    lines.push(
      `ISSUE ${issue.contractType} ${issue.path}${rule} ${issue.code}: ${issue.message}${valid}`,
    )
  }
  if (report.issues.length > 0) lines.push('CASES not run: the domain is invalid')
  for (const item of report.cases) {
    const counts = Object.entries(item.counts)
      .map(([status, count]) => `${status}=${count}`)
      .join(' ')
    lines.push(`CASE ${item.file} ${item.failed ? 'FAILED' : 'ok'} ${item.error ?? counts}`)
  }
  lines.push(`exit code ${report.ok ? 0 : 1}`)
  return lines.join('\n')
}
