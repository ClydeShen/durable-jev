import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { type RuleConstraints, ruleSetInput, validateRuleSet } from '@durable-jev/rule-engine'
import type { DomainDefinition } from './define-domain.js'
import { evaluatorRefs } from './define-evaluator.js'
import { type DomainIssue, issueAt } from './domain-issue.js'

type JsonObject = Record<string, unknown>

function isObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function readJson(path: string): unknown {
  return JSON.parse(readFileSync(path, 'utf8'))
}

function unreadable(file: string, error: unknown): DomainIssue[] {
  const reason = error instanceof Error ? error.message : String(error)
  return [
    issueAt(
      'DomainDefinition',
      'rulePack',
      'RULE_PACK_UNREADABLE',
      `cannot read ${file}: ${reason}`,
    ),
  ]
}

/** The rule ids of the domain's rules file, or undefined when it cannot be read. */
export function ruleIdsOf(definition: DomainDefinition): string[] | undefined {
  try {
    const document = readJson(
      join(definition.materialsDirectory, definition.rulePack?.rules ?? 'rules.json'),
    )
    const rules = isObject(document) && Array.isArray(document.rules) ? document.rules : []
    return rules.flatMap((rule) =>
      isObject(rule) && typeof rule.ruleId === 'string' ? [rule.ruleId] : [],
    )
  } catch {
    return undefined
  }
}

/**
 * The rule engine's constraints for a domain: its vocabulary plus the agent ids it declares.
 * The rule core loads and validates the rule pack with the same constraints.
 */
export function ruleConstraintsOf(definition: DomainDefinition): RuleConstraints {
  const { vocabulary } = definition
  return {
    rootScope: vocabulary.rootScope,
    scopes: vocabulary.scopes,
    agents: definition.agents.map((agent) => agent.id),
    roles: vocabulary.roles,
    invalidationTriggers: vocabulary.invalidationTriggers,
    ...(vocabulary.classification ? { classification: vocabulary.classification } : {}),
    ...(vocabulary.applicabilityDimensions
      ? { applicabilityDimensions: vocabulary.applicabilityDimensions }
      : {}),
    ...(vocabulary.lookupTableCategories
      ? { lookupTableCategories: vocabulary.lookupTableCategories }
      : {}),
    ...(vocabulary.requiresApplicability
      ? { requiresApplicability: vocabulary.requiresApplicability }
      : {}),
  }
}

function codeEvaluatorRef(rule: JsonObject): string | undefined {
  const evaluation = rule.evaluation
  return isObject(evaluation) && evaluation.kind === 'code' && typeof evaluation.ref === 'string'
    ? evaluation.ref
    : undefined
}

function evaluatorOwnerIssues(definition: DomainDefinition, input: unknown): DomainIssue[] {
  if (!isObject(input) || !Array.isArray(input.rules)) return []
  const agentIds = new Set(definition.agents.map((agent) => agent.id))
  const evaluatorByRef = new Map(
    definition.evaluators.flatMap((evaluator) =>
      evaluatorRefs(evaluator).map((ref) => [ref, evaluator] as const),
    ),
  )
  return input.rules.flatMap((rule): DomainIssue[] => {
    if (!isObject(rule) || typeof rule.ruleId !== 'string' || typeof rule.owner !== 'string') {
      return []
    }
    const ref = codeEvaluatorRef(rule)
    const evaluator = ref ? evaluatorByRef.get(ref) : undefined
    if (!evaluator || !agentIds.has(evaluator.owner) || rule.owner === evaluator.owner) return []
    return [
      {
        ...issueAt(
          'RuleDefinition',
          `rulePack.rules[${rule.ruleId}]`,
          'EVALUATOR_OWNER_MISMATCH',
          `code rule ${rule.ruleId} is owned by ${rule.owner}, but evaluator ${evaluator.id} is owned by ${evaluator.owner}`,
          [evaluator.owner],
        ),
        ruleId: rule.ruleId,
      },
    ]
  })
}

/**
 * Validates the domain's rule pack with the rule engine, against the domain's vocabulary, its
 * agent ids, its evaluator ids and the parameter names in its parameters file. Every rule engine
 * issue becomes an issue of contract type `RuleDefinition` that carries the rule id.
 */
export function rulePackIssues(definition: DomainDefinition): DomainIssue[] {
  const rulesFile = definition.rulePack?.rules ?? 'rules.json'
  const parametersFile = definition.rulePack?.parameters ?? 'policy-parameters.json'
  let rules: unknown
  let parameters: unknown
  try {
    rules = readJson(join(definition.materialsDirectory, rulesFile))
  } catch (error) {
    return unreadable(rulesFile, error)
  }
  try {
    parameters = readJson(join(definition.materialsDirectory, parametersFile))
  } catch (error) {
    return unreadable(parametersFile, error)
  }
  const parameterNames =
    isObject(parameters) && isObject(parameters.parameters) ? parameters.parameters : {}
  const constraints = ruleConstraintsOf(definition)
  const translated = ruleSetInput(rules, constraints)
  const validation = validateRuleSet(translated, {
    policyParameters: new Set(Object.keys(parameterNames)),
    evaluatorRefs: new Set(definition.evaluators.flatMap(evaluatorRefs)),
    constraints,
  })
  return [
    ...validation.issues.map((issue) => ({
      ...issueAt(
        'RuleDefinition',
        issue.ruleId ? `rulePack.rules[${issue.ruleId}]` : 'rulePack',
        issue.code,
        issue.message,
        issue.validValues,
      ),
      ...(issue.ruleId ? { ruleId: issue.ruleId } : {}),
    })),
    ...evaluatorOwnerIssues(definition, translated),
  ]
}
