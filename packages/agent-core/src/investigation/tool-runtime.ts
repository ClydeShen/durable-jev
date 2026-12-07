import {
  defineInvestigationTool,
  type InvestigationTool,
  jsonSchemaParameters,
} from '@durable-jev/agent-harness'
import type { BusinessCase } from '@durable-jev/contracts'
import {
  type DraftToolCallContext,
  type JsonMergePatch,
  type ToolCallContext,
  type ToolDefinition,
  toolContracts,
} from '@durable-jev/domain-contract'
import type { RuleOutcome } from '@durable-jev/rule-engine'
import type { Db } from '@durable-jev/store'
import { readOnlyDatabase } from '../adapters/read-only-database.js'
import type { CaseRepository, DurableExecution } from '../ports/index.js'

/** What the core knows about the investigation a tool call belongs to. */
export interface ToolScope {
  investigationId: string
  caseId: string
  caseRevision: number
  incident: unknown
}

export interface ToolRuntimeOptions<Case extends BusinessCase> {
  /** The tools to run; the investigation offers exactly these. */
  tools: readonly ToolDefinition<Case>[]
  db: Db
  durable: DurableExecution
  cases: CaseRepository<Case>
  materialsDirectory: string
  /** What-if evaluation of a case with a merge patch applied; `trial` fails without it. */
  trial?(caseData: Case, patch: JsonMergePatch): Promise<readonly RuleOutcome[]>
}

class ToolOutputError extends Error {
  constructor(tool: string, reason: string) {
    super(`tool ${tool} returned a result that does not match its output schema: ${reason}`)
    this.name = 'ToolOutputError'
  }
}

/** The context of one call: the investigation's case, the investigation and `trial`. */
export function toolCallContext<Case extends BusinessCase>(
  options: ToolRuntimeOptions<Case>,
  scope: ToolScope,
): ToolCallContext<Case> {
  const caseData = options.cases.caseRecord(scope.caseId)?.data
  if (!caseData) throw new Error(`case ${scope.caseId} does not exist`)
  return {
    case: caseData,
    investigation: {
      id: scope.investigationId,
      incident: scope.incident,
      caseRevision: scope.caseRevision,
    },
    trial: async (patch) => {
      if (!options.trial) throw new Error('this investigation has no trial evaluation')
      return options.trial(caseData, patch)
    },
  }
}

function draftContextOf<Case extends BusinessCase>(
  options: ToolRuntimeOptions<Case>,
  scope: ToolScope,
): DraftToolCallContext<Case> {
  return {
    ...toolCallContext(options, scope),
    record: (eventName, payload) =>
      options.cases.record({ caseId: scope.caseId, eventName, payload }),
  }
}

function toolFunctionOf<Case extends BusinessCase>(
  options: ToolRuntimeOptions<Case>,
  tool: ToolDefinition<Case>,
): (input: unknown, scope: ToolScope) => unknown {
  const base = { materialsDirectory: options.materialsDirectory }
  if (tool.mode === 'read') {
    const run = tool.create({ ...base, db: readOnlyDatabase(options.db) })
    return (input, scope) => run(input, toolCallContext(options, scope))
  }
  const run = tool.create({ ...base, db: options.db, durable: options.durable })
  return (input, scope) => run(input, draftContextOf(options, scope))
}

/**
 * Turns declared tools into the harness's tools. Each call is validated against the tool's
 * `input`, runs with a context built from the investigation's case, and its result is validated
 * against `output` before the model sees it; an invalid result is a failed call. A read tool
 * gets a read-only database and no `durable` port; a draft tool gets both and `record`.
 */
export function investigationTools<Case extends BusinessCase>(
  options: ToolRuntimeOptions<Case>,
): InvestigationTool<ToolScope>[] {
  const contracts = new Map(
    toolContracts(options.tools).map((contract) => [contract.name, contract]),
  )
  return options.tools.map((tool) => {
    const contract = contracts.get(tool.id)
    if (!contract) throw new Error(`tool ${tool.id} has no contract`)
    const run = toolFunctionOf(options, tool)
    return defineInvestigationTool({
      name: tool.id,
      description: tool.description,
      parameters: jsonSchemaParameters(contract.inputSchema),
      execute: async (args, scope: ToolScope) => {
        const result = tool.output.safeParse(await run(tool.input.parse(args), scope))
        if (!result.success) throw new ToolOutputError(tool.id, result.error.message)
        return result.data
      },
    })
  })
}
