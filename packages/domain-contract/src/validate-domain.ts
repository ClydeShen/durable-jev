import { existsSync, readFileSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import type { DomainDefinition } from './define-domain.js'
import { type DomainIssue, type DomainValidation, issueAt } from './domain-issue.js'
import { caseStatuses } from './registry.js'
import { caseFileIssues } from './validate-cases.js'
import { consolePresentationIssues } from './validate-presentation.js'
import { ruleIdsOf, rulePackIssues } from './validate-rule-pack.js'
import { investigationIssues, toolIssues } from './validate-tools.js'

/** Options of {@link validateDomain}. */
export interface ValidateDomainOptions {
  /**
   * The domain's folder (the one holding `package.json`, `src/` and `materials/`). When given,
   * the folder name, package name and the evaluator and tool files are checked too.
   */
  domainDirectory?: string
}

const kebabCase = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/

function kebabIssues(
  contractType: string,
  collection: string,
  ids: readonly string[],
  field = 'id',
): DomainIssue[] {
  return ids.flatMap((id, index) =>
    kebabCase.test(id)
      ? []
      : [
          issueAt(
            contractType,
            collection ? `${collection}[${index}].${field}` : field,
            'NAME_NOT_KEBAB_CASE',
            `${contractType} id ${id} must be kebab-case (lowercase words joined by hyphens)`,
          ),
        ],
  )
}

function duplicateIssues(
  contractType: string,
  collection: string,
  ids: readonly string[],
): DomainIssue[] {
  return ids.flatMap((id, index) => {
    const first = ids.indexOf(id)
    return first === index
      ? []
      : [
          issueAt(
            contractType,
            `${collection}[${index}].id`,
            'DUPLICATE_ID',
            `${contractType} id ${id} is already used by ${collection}[${first}]`,
          ),
        ]
  })
}

/** Reports an alias (`materialRefs`) that repeats an evaluator id or another evaluator's alias. */
function aliasIssues(definition: DomainDefinition): DomainIssue[] {
  const owner = new Map<string, string>()
  for (const evaluator of definition.evaluators) owner.set(evaluator.id, evaluator.id)
  const issues: DomainIssue[] = []
  definition.evaluators.forEach((evaluator, index) => {
    for (const alias of evaluator.materialRefs ?? []) {
      const taken = owner.get(alias)
      if (taken !== undefined && !(taken === evaluator.id && alias !== evaluator.id)) {
        issues.push(
          issueAt(
            'EvaluatorDefinition',
            `evaluators[${index}].materialRefs`,
            'DUPLICATE_ID',
            `alias ${alias} of evaluator ${evaluator.id} is already an id or alias of evaluator ${taken}`,
          ),
        )
      } else owner.set(alias, evaluator.id)
    }
  })
  return issues
}

function referenceIssues(definition: DomainDefinition): DomainIssue[] {
  const agentIds = definition.agents.map((agent) => agent.id)
  const toolIds = definition.tools.map((tool) => tool.id)
  const evaluatorOwners = definition.evaluators.flatMap((evaluator, index) =>
    agentIds.includes(evaluator.owner)
      ? []
      : [
          issueAt(
            'EvaluatorDefinition',
            `evaluators[${index}].owner`,
            'UNKNOWN_REFERENCE',
            `evaluator ${evaluator.id} is owned by ${evaluator.owner}, which is not a declared agent`,
            agentIds,
          ),
        ],
  )
  const agentTools = definition.agents.flatMap((agent, index) =>
    (agent.tools ?? []).flatMap((toolId, toolIndex) =>
      toolIds.includes(toolId)
        ? []
        : [
            issueAt(
              'AgentDeclaration',
              `agents[${index}].tools[${toolIndex}]`,
              'UNKNOWN_REFERENCE',
              `agent ${agent.id} uses tool ${toolId}, which is not a declared tool`,
              toolIds,
            ),
          ],
    ),
  )
  return [...evaluatorOwners, ...agentTools]
}

function summaryFieldIssues(definition: DomainDefinition): DomainIssue[] {
  const labelled = Object.keys(definition.presentation.fieldLabels)
  return definition.presentation.summaryFields.flatMap((field, index) =>
    labelled.includes(field)
      ? []
      : [
          issueAt(
            'DomainPresentation',
            `presentation.summaryFields[${index}]`,
            'UNKNOWN_SUMMARY_FIELD',
            `summary field ${field} has no entry in fieldLabels`,
            labelled,
          ),
        ],
  )
}

function missingLabels(
  path: string,
  noun: string,
  required: readonly string[],
  labels: Record<string, string>,
): DomainIssue[] {
  const labelled = Object.keys(labels)
  const missing = required.flatMap((key) =>
    labelled.includes(key)
      ? []
      : [
          issueAt(
            'DomainPresentation',
            `${path}.${key}`,
            'MISSING_LABEL',
            `${noun} ${key} has no label in ${path}`,
            required,
          ),
        ],
  )
  const unknown = labelled.flatMap((key) =>
    required.includes(key)
      ? []
      : [
          issueAt(
            'DomainPresentation',
            `${path}.${key}`,
            'UNKNOWN_REFERENCE',
            `${path} labels ${key}, which is not a declared ${noun}`,
            required,
          ),
        ],
  )
  return [...missing, ...unknown]
}

function presentationIssues(definition: DomainDefinition): DomainIssue[] {
  const { presentation, vocabulary } = definition
  return [
    ...summaryFieldIssues(definition),
    ...missingLabels(
      'presentation.statusLabels',
      'case status',
      caseStatuses,
      presentation.statusLabels,
    ),
    ...missingLabels('presentation.roleLabels', 'role', vocabulary.roles, presentation.roleLabels),
    ...consolePresentationIssues(definition),
  ]
}

function completionIssues(definition: DomainDefinition): DomainIssue[] {
  const { completion, vocabulary } = definition
  const ruleIds = ruleIdsOf(definition)
  return [
    ...(ruleIds === undefined || ruleIds.includes(completion.gateRule)
      ? []
      : [
          issueAt(
            'DomainCompletion',
            'completion.gateRule',
            'UNKNOWN_REFERENCE',
            `completion gate rule ${completion.gateRule} is not a rule of the rule pack`,
            ruleIds,
          ),
        ]),
    ...(vocabulary.roles.includes(completion.role)
      ? []
      : [
          issueAt(
            'DomainCompletion',
            'completion.role',
            'UNKNOWN_REFERENCE',
            `completion role ${completion.role} is not a declared role`,
            vocabulary.roles,
          ),
        ]),
  ]
}

function missingFile(contractType: string, path: string, directory: string): DomainIssue[] {
  return existsSync(join(directory, path))
    ? []
    : [
        issueAt(
          contractType,
          path,
          'MISSING_SOURCE_FILE',
          `${contractType} file ${path} does not exist`,
        ),
      ]
}

function packageName(directory: string): string | undefined {
  try {
    const manifest = JSON.parse(readFileSync(join(directory, 'package.json'), 'utf8')) as {
      name?: unknown
    }
    return typeof manifest.name === 'string' ? manifest.name : undefined
  } catch {
    return undefined
  }
}

function directoryIssues(definition: DomainDefinition, domainDirectory: string): DomainIssue[] {
  const directory = resolve(domainDirectory)
  const folder = basename(directory)
  const expectedPackage = `@durable-jev/domain-${definition.id}`
  const actualPackage = packageName(directory)
  return [
    ...(folder === definition.id
      ? []
      : [
          issueAt(
            'DomainDefinition',
            'id',
            'FOLDER_NAME_MISMATCH',
            `domain id ${definition.id} must equal its folder name ${folder}`,
            [folder],
          ),
        ]),
    ...(actualPackage === expectedPackage
      ? []
      : [
          issueAt(
            'DomainDefinition',
            'package.json',
            'PACKAGE_NAME_MISMATCH',
            `package name ${actualPackage ?? '(none)'} must be ${expectedPackage}`,
            [expectedPackage],
          ),
        ]),
    ...definition.evaluators.flatMap((evaluator) =>
      missingFile('EvaluatorDefinition', `src/evaluators/${evaluator.id}.ts`, directory),
    ),
    ...definition.tools.flatMap((tool) =>
      missingFile('ToolDefinition', `src/tools/${tool.id}.ts`, directory),
    ),
    ...definition.investigations.flatMap((investigation) =>
      missingFile(
        'InvestigationDefinition',
        `src/investigations/${investigation.id}.ts`,
        directory,
      ),
    ),
  ]
}

/**
 * Checks a domain against the contract and returns every problem found, in a fixed order; it
 * never throws on an invalid domain. Each issue names the contract type, the path, the rule id
 * where there is one, and the valid values.
 *
 * It checks: kebab-case ids (domain, agents, evaluators, tools, investigations); unique ids; that evaluators are
 * owned by declared agents, that evaluator aliases (`materialRefs`) are unique, and agents use declared tools; the rule pack through the rule engine
 * against the vocabulary (which includes: code rules reference a declared evaluator); case files
 * (names, `cases.read`, `caseSchema`, `factsOf`); that summary fields have labels and every case
 * status and role has a label; tools (description length, object input schema, examples that parse,
 * activity placeholders that are input fields); that investigations name declared agents, tools
 * and roles; and that `completion` names a rule and a role. With
 * `options.domainDirectory` it also checks the folder name, the package name
 * `@durable-jev/domain-<id>` and the files `src/evaluators/<id>.ts`, `src/tools/<id>.ts` and `src/investigations/<id>.ts`.
 *
 * @example
 * const { valid, issues } = validateDomain(domain, { domainDirectory: 'domains/insurance' })
 */
export function validateDomain(
  definition: DomainDefinition,
  options: ValidateDomainOptions = {},
): DomainValidation {
  const evaluatorIds = definition.evaluators.map((evaluator) => evaluator.id)
  const toolIds = definition.tools.map((tool) => tool.id)
  const agentIds = definition.agents.map((agent) => agent.id)
  const investigationIds = definition.investigations.map((investigation) => investigation.id)
  const issues = [
    ...kebabIssues('DomainDefinition', '', [definition.id]),
    ...kebabIssues('AgentDeclaration', 'agents', agentIds),
    ...kebabIssues('EvaluatorDefinition', 'evaluators', evaluatorIds),
    ...kebabIssues('ToolDefinition', 'tools', toolIds),
    ...kebabIssues('InvestigationDefinition', 'investigations', investigationIds),
    ...duplicateIssues('AgentDeclaration', 'agents', agentIds),
    ...duplicateIssues('EvaluatorDefinition', 'evaluators', evaluatorIds),
    ...duplicateIssues('ToolDefinition', 'tools', toolIds),
    ...duplicateIssues('InvestigationDefinition', 'investigations', investigationIds),
    ...aliasIssues(definition),
    ...(options.domainDirectory ? directoryIssues(definition, options.domainDirectory) : []),
    ...referenceIssues(definition),
    ...toolIssues(definition),
    ...investigationIssues(definition),
    ...completionIssues(definition),
    ...rulePackIssues(definition),
    ...caseFileIssues(definition),
    ...presentationIssues(definition),
  ]
  return { valid: issues.length === 0, issues }
}
