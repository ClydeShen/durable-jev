import {
  type InvestigationDefinition,
  type InvestigationResult,
  investigationResultToolId,
  type ToolContract,
  type ToolDefinition,
  toolContracts,
} from '@durable-jev/domain-contract'
import { z } from 'zod'

const description =
  'Submits the result of the investigation, exactly once: decision "propose" with a proposal when the findings support one, or decision "escalate" to hand the case to a person when they do not. A person still confirms any proposal. Do not call it before the evidence is gathered.'

function resultSchemaOf(definition: InvestigationDefinition) {
  const rationale = z.string().min(1)
  return z.discriminatedUnion('decision', [
    z.object({ decision: z.literal('propose'), proposal: definition.proposal, rationale }),
    z.object({ decision: z.literal('escalate'), rationale }),
  ])
}

/** Checks the arguments of the result tool; throws a readable error for a malformed result. */
export function parseInvestigationResult(
  definition: InvestigationDefinition,
  args: unknown,
): InvestigationResult {
  return resultSchemaOf(definition).parse(args)
}

/**
 * What the model receives for the core's result tool. The root is a flat object so every model
 * provider accepts it; `parseInvestigationResult` enforces which fields each decision needs.
 */
export function resultToolContract(definition: InvestigationDefinition): ToolContract {
  const { $schema, ...proposal } = z.toJSONSchema(definition.proposal, { io: 'input' })
  return {
    name: investigationResultToolId,
    description,
    inputSchema: {
      type: 'object',
      properties: {
        decision: { type: 'string', enum: ['propose', 'escalate'] },
        proposal: { ...proposal, description: 'Required for "propose"; leave out for "escalate"' },
        rationale: { type: 'string', minLength: 1 },
      },
      required: ['decision', 'rationale'],
      additionalProperties: false,
    },
  }
}

/**
 * The tools an investigation sends to a model, in a deterministic order (by name): its declared
 * tools and the core's result tool.
 */
export function investigationToolBlock(
  definition: InvestigationDefinition,
  tools: readonly ToolDefinition[],
): ToolContract[] {
  const offered = tools.filter((tool) => definition.tools.includes(tool.id))
  return [...toolContracts(offered), resultToolContract(definition)].sort(
    (first, second) => Number(first.name > second.name) - Number(first.name < second.name),
  )
}

/** The sentence the console shows for a call of the result tool, filled from the call's arguments. */
export function resultActivity(definition: InvestigationDefinition, args: unknown): string {
  const call = (args ?? {}) as { decision?: string; proposal?: Record<string, unknown> }
  return call.decision === 'escalate'
    ? definition.activity.escalate
    : renderActivity(definition.activity.propose, call.proposal)
}

/** Fills `{field}` placeholders from an object's top-level fields; a missing field leaves nothing. */
export function renderActivity(sentence: string, values: unknown): string {
  const fields = (values ?? {}) as Record<string, unknown>
  return sentence.replace(/\{([^{}]*)\}/g, (_match, field: string) => String(fields[field] ?? ''))
}
