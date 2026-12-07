import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fromMaterialRule, validateRuleSet } from '@durable-jev/rule-engine'
import type { DomainDefinition } from './define-domain.js'
import { type DomainIssue, issueAt } from './domain-issue.js'

type JsonObject = Record<string, unknown>

function isObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function readJson(path: string): unknown {
  return JSON.parse(readFileSync(path, 'utf8'))
}

/** Reads the rule pack of a domain the way the rule core does, in contract shape. */
function ruleSetDocument(definition: DomainDefinition, rules: unknown): unknown {
  if (!isObject(rules)) return rules
  const { classification, rootScope } = definition.vocabulary
  const selection = isObject(rules.selection)
    ? { selection: { ...classification, ...rules.selection } }
    : {}
  return {
    rootScope,
    ...rules,
    ...(Array.isArray(rules.rules) ? { rules: rules.rules.map(fromMaterialRule) } : {}),
    ...selection,
  }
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
  const { vocabulary } = definition
  const validation = validateRuleSet(ruleSetDocument(definition, rules), {
    policyParameters: new Set(Object.keys(parameterNames)),
    evaluatorRefs: new Set(definition.evaluators.map((evaluator) => evaluator.id)),
    constraints: {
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
        ? { mixingCategories: vocabulary.lookupTableCategories }
        : {}),
      ...(vocabulary.requiresApplicability
        ? { requiresApplicability: vocabulary.requiresApplicability }
        : {}),
    },
  })
  return validation.issues.map((issue) => ({
    ...issueAt(
      'RuleDefinition',
      issue.ruleId ? `rulePack.rules[${issue.ruleId}]` : 'rulePack',
      issue.code,
      issue.message,
      issue.validValues,
    ),
    ...(issue.ruleId ? { ruleId: issue.ruleId } : {}),
  }))
}
