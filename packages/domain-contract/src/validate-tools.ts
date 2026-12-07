import { z } from 'zod'
import type { DomainDefinition } from './define-domain.js'
import { inputSchemaOf } from './define-tool.js'
import { type DomainIssue, issueAt } from './domain-issue.js'

const descriptionLength = { min: 20, max: 400 }
const placeholder = /\{([^{}]*)\}/g

function descriptionIssues(definition: DomainDefinition): DomainIssue[] {
  return definition.tools.flatMap((tool, index) => {
    const length = tool.description.trim().length
    return length >= descriptionLength.min && length <= descriptionLength.max
      ? []
      : [
          issueAt(
            'ToolDefinition',
            `tools[${index}].description`,
            'TOOL_DESCRIPTION_LENGTH',
            `description of tool ${tool.id} has ${length} characters; say when to use the tool and when not to in ${descriptionLength.min} to ${descriptionLength.max}`,
          ),
        ]
  })
}

function inputFieldsOf(tool: DomainDefinition['tools'][number]): string[] | undefined {
  try {
    return Object.keys(inputSchemaOf(tool).properties ?? {})
  } catch {
    return undefined
  }
}

function schemaIssues(definition: DomainDefinition): DomainIssue[] {
  return definition.tools.flatMap((tool, index) => {
    try {
      inputSchemaOf(tool)
      return []
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error)
      return [
        issueAt(
          'ToolDefinition',
          `tools[${index}].input`,
          'TOOL_INPUT_SCHEMA',
          `input of tool ${tool.id} must be a zod object schema a model can read: ${reason}`,
        ),
      ]
    }
  })
}

function exampleIssues(definition: DomainDefinition): DomainIssue[] {
  return definition.tools.flatMap((tool, index) => {
    if (tool.examples.length === 0) {
      return [
        issueAt(
          'ToolDefinition',
          `tools[${index}].examples`,
          'TOOL_EXAMPLE_MISSING',
          `tool ${tool.id} needs at least one example input`,
        ),
      ]
    }
    return tool.examples.flatMap((example, exampleIndex) => {
      const parsed = tool.input.safeParse(example)
      return parsed.success
        ? []
        : parsed.error.issues.map((problem) => {
            const path = problem.path.map((part) => `.${String(part)}`).join('')
            return issueAt(
              'ToolDefinition',
              `tools[${index}].examples[${exampleIndex}]${path}`,
              'TOOL_EXAMPLE_INVALID',
              `example ${exampleIndex} of tool ${tool.id} does not match its input schema: ${problem.message}`,
            )
          })
    })
  })
}

function activityIssues(definition: DomainDefinition): DomainIssue[] {
  return definition.tools.flatMap((tool, index) => {
    const fields = inputFieldsOf(tool)
    if (tool.activity.trim() === '') {
      return [
        issueAt(
          'ToolDefinition',
          `tools[${index}].activity`,
          'TOOL_ACTIVITY_EMPTY',
          `tool ${tool.id} needs an activity sentence`,
          fields,
        ),
      ]
    }
    if (!fields) return []
    return [...tool.activity.matchAll(placeholder)].flatMap((match) => {
      const field = match[1] ?? ''
      return fields.includes(field)
        ? []
        : [
            issueAt(
              'ToolDefinition',
              `tools[${index}].activity`,
              'UNKNOWN_ACTIVITY_FIELD',
              `activity of tool ${tool.id} uses {${field}}, which is not a top-level input field`,
              fields,
            ),
          ]
    })
  })
}

/** Reports a tool whose description, input schema, examples or activity break the contract. */
export function toolIssues(definition: DomainDefinition): DomainIssue[] {
  return [
    ...descriptionIssues(definition),
    ...schemaIssues(definition),
    ...exampleIssues(definition),
    ...activityIssues(definition),
  ]
}

function unknownValue(
  contractType: string,
  path: string,
  message: string,
  validValues: readonly string[],
): DomainIssue {
  return issueAt(contractType, path, 'UNKNOWN_REFERENCE', message, validValues)
}

function proposalFieldsOf(
  investigation: DomainDefinition['investigations'][number],
): string[] | undefined {
  try {
    const schema = z.toJSONSchema(investigation.proposal, { io: 'input' })
    return schema.type === 'object' ? Object.keys(schema.properties ?? {}) : undefined
  } catch {
    return undefined
  }
}

function resultActivityIssues(definition: DomainDefinition): DomainIssue[] {
  return definition.investigations.flatMap((investigation, index) => {
    const proposalFields = proposalFieldsOf(investigation)
    return (['propose', 'escalate'] as const).flatMap((kind) => {
      const path = `investigations[${index}].activity.${kind}`
      const sentence = investigation.activity[kind]
      if (sentence.trim() === '') {
        return [
          issueAt(
            'InvestigationDefinition',
            path,
            'INVESTIGATION_ACTIVITY_EMPTY',
            `investigation ${investigation.id} needs an ${kind} activity sentence`,
          ),
        ]
      }
      if (kind === 'escalate' || !proposalFields) return []
      return [...sentence.matchAll(placeholder)].flatMap((match) => {
        const field = match[1] ?? ''
        return proposalFields.includes(field)
          ? []
          : [
              issueAt(
                'InvestigationDefinition',
                path,
                'UNKNOWN_ACTIVITY_FIELD',
                `activity of investigation ${investigation.id} uses {${field}}, which is not a top-level proposal field`,
                proposalFields,
              ),
            ]
      })
    })
  })
}

/** Reports an investigation whose owner, tools, decider role or activity break the contract. */
export function investigationIssues(definition: DomainDefinition): DomainIssue[] {
  return [...referenceIssues(definition), ...resultActivityIssues(definition)]
}

function referenceIssues(definition: DomainDefinition): DomainIssue[] {
  const agentIds = definition.agents.map((agent) => agent.id)
  const toolIds = definition.tools.map((tool) => tool.id)
  const { roles } = definition.vocabulary
  return definition.investigations.flatMap((investigation, index) => {
    const at = `investigations[${index}]`
    const owner = agentIds.includes(investigation.owner)
      ? []
      : [
          unknownValue(
            'InvestigationDefinition',
            `${at}.owner`,
            `investigation ${investigation.id} is owned by ${investigation.owner}, which is not a declared agent`,
            agentIds,
          ),
        ]
    const tools = investigation.tools.flatMap((toolId, toolIndex) =>
      toolIds.includes(toolId)
        ? []
        : [
            unknownValue(
              'InvestigationDefinition',
              `${at}.tools[${toolIndex}]`,
              `investigation ${investigation.id} uses tool ${toolId}, which is not a declared tool`,
              toolIds,
            ),
          ],
    )
    const role = roles.includes(investigation.deciderRole)
      ? []
      : [
          unknownValue(
            'InvestigationDefinition',
            `${at}.deciderRole`,
            `investigation ${investigation.id} is decided by ${investigation.deciderRole}, which is not a declared role`,
            roles,
          ),
        ]
    return [...owner, ...tools, ...role]
  })
}
