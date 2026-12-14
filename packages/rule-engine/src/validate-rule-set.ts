import {
  answersQuestionKind,
  declaredJudges,
  type QuestionKind,
  type RuleId,
} from '@durable-jev/contracts'
import { type CollectionScope, type Expression, referencedRules } from './expression.js'
import { feelSyntaxError, parametersReferencedBy } from './feel.js'
import {
  type LookupTableEntry,
  type RuleDefinition,
  type RuleScope,
  type RuleSet,
  ruleSetSchema,
} from './rule-definition.js'

type ValidationIssueCode =
  | 'SCHEMA'
  | 'DOMAIN'
  | 'DUPLICATE_RULE'
  | 'MISSING_REFERENCE'
  | 'UNDECLARED_DEPENDENCY'
  | 'SCOPE_MISMATCH'
  | 'EVALUATION_SHAPE'
  | 'UNKNOWN_EVALUATOR'
  | 'MISSING_PARAMETER'
  | 'UNDECLARED_PARAMETER'
  | 'EXPRESSION_SYNTAX'
  | 'CYCLE'
  | 'MISSING_APPLICABILITY'
  | 'UNKNOWN_APPLICABILITY'
  | 'SELECTION'
  | 'LOOKUP_TABLE_CONFLICT'
  | 'LOOKUP_TABLE_INCOMPLETE'
  | 'LOOKUP_TABLE_QUALIFICATION'
  | 'LOOKUP_TABLE_CATEGORY'

export interface ValidationIssue {
  code: ValidationIssueCode
  ruleId?: RuleId
  message: string
  /** The values the rule could have used, when the issue is an unknown name. */
  validValues?: string[]
}

export interface RuleSetValidation {
  valid: boolean
  issues: ValidationIssue[]
  ruleSet?: RuleSet
}

export interface ValidationEnvironment {
  policyParameters: ReadonlySet<string>
  evaluatorRefs?: ReadonlySet<string>
  constraints?: RuleConstraints
}

/** Business vocabulary supplied by the domain, not inferred from rule identifiers. */
export interface RuleConstraints {
  rootScope?: string
  scopes?: readonly string[]
  agents?: readonly string[]
  roles?: readonly string[]
  invalidationTriggers?: readonly string[]
  classification?: { scope: string; dimension: string }
  applicabilityDimensions?: readonly string[]
  lookupTableCategories?: readonly string[]
  requiresApplicability?(ruleId: string): boolean
}

function expressionsOf(rule: RuleDefinition): Expression[] {
  return [
    rule.appliesWhen,
    rule.combiner,
    ...(rule.humanGate?.steps.map((step) => step.appliesWhen) ?? []),
  ].filter((expression): expression is Expression => expression !== undefined)
}

function scopeIssues(
  rule: RuleDefinition,
  expression: Expression,
  scopeOf: ReadonlyMap<RuleId, RuleScope>,
  rootScope: string,
  evaluationScope: RuleScope | CollectionScope = rule.scope,
): ValidationIssue[] {
  const within = (child: Expression, childScope = evaluationScope) =>
    scopeIssues(rule, child, scopeOf, rootScope, childScope)
  switch (expression.op) {
    case 'feel':
      return []
    case 'ref':
    case 'observed': {
      const target = scopeOf.get(expression.ruleId)
      if (!target || target === rootScope || target === evaluationScope) return []
      return [
        {
          code: 'SCOPE_MISMATCH',
          ruleId: rule.ruleId,
          message: `${expression.ruleId} is ${target}-scoped and cannot be read in ${evaluationScope} scope without allOf/anyOf`,
        },
      ]
    }
    case 'and':
    case 'or':
      return expression.of.flatMap((child) => within(child))
    case 'not':
      return within(expression.of)
    case 'ifThen':
      return [...within(expression.condition), ...within(expression.consequence)]
    case 'allOf':
    case 'anyOf':
      if (evaluationScope === expression.scope) {
        return [
          {
            code: 'SCOPE_MISMATCH',
            ruleId: rule.ruleId,
            message: `${expression.op}(${expression.scope}) cannot be nested inside its own scope`,
          },
        ]
      }
      return within(expression.of, expression.scope)
  }
}

function referenceIssues(
  rule: RuleDefinition,
  scopeOf: ReadonlyMap<RuleId, RuleScope>,
  rootScope: string,
): ValidationIssue[] {
  const declared = new Set(rule.dependsOn)
  const missing = rule.dependsOn
    .filter((ruleId) => !scopeOf.has(ruleId))
    .map(
      (ruleId): ValidationIssue => ({
        code: 'MISSING_REFERENCE',
        ruleId: rule.ruleId,
        message: `depends on unknown rule ${ruleId}`,
      }),
    )
  const undeclared = [...new Set(expressionsOf(rule).flatMap(referencedRules))]
    .filter((ruleId) => !declared.has(ruleId))
    .map(
      (ruleId): ValidationIssue => ({
        code: scopeOf.has(ruleId) ? 'UNDECLARED_DEPENDENCY' : 'MISSING_REFERENCE',
        ruleId: rule.ruleId,
        message: `expression reads ${ruleId} which is not in dependsOn`,
      }),
    )
  const scopes = expressionsOf(rule).flatMap((expression) =>
    scopeIssues(rule, expression, scopeOf, rootScope),
  )
  return [...missing, ...undeclared, ...scopes]
}

const configByKind = {
  lookupTable: 'lookupTable',
  combinator: 'combiner',
  humanGate: 'humanGate',
  expression: 'expression',
  judgement: 'judgement',
} as const

function evaluationIssues(
  rule: RuleDefinition,
  environment: ValidationEnvironment,
): ValidationIssue[] {
  const issues: ValidationIssue[] = []
  const { kind, ref } = rule.evaluation
  for (const [configuredKind, field] of Object.entries(configByKind)) {
    if ((kind === configuredKind) !== Boolean(rule[field])) {
      issues.push({
        code: 'EVALUATION_SHAPE',
        ruleId: rule.ruleId,
        message: `${configuredKind} rules need ${field} and other rules must not have it`,
      })
    }
  }
  if (rule.humanGate?.taskType === 'OPERATION' && rule.humanGate.steps.length !== 1) {
    issues.push({
      code: 'EVALUATION_SHAPE',
      ruleId: rule.ruleId,
      message: 'an operation gate has exactly one step; only approvals form chains',
    })
  }
  const registered = kind === 'code'
  if (registered && environment.evaluatorRefs && !environment.evaluatorRefs.has(ref)) {
    issues.push({
      code: 'UNKNOWN_EVALUATOR',
      ruleId: rule.ruleId,
      message: `no ${kind} evaluator registered as ${ref}`,
      validValues: [...environment.evaluatorRefs],
    })
  }
  return issues
}

function feelConditionsIn(expression: Expression): string[] {
  switch (expression.op) {
    case 'feel':
      return [expression.expression]
    case 'ref':
    case 'observed':
      return []
    case 'and':
    case 'or':
      return expression.of.flatMap(feelConditionsIn)
    case 'not':
    case 'allOf':
    case 'anyOf':
      return feelConditionsIn(expression.of)
    case 'ifThen':
      return [
        ...feelConditionsIn(expression.condition),
        ...feelConditionsIn(expression.consequence),
      ]
  }
}

function feelExpressionsOf(rule: RuleDefinition): string[] {
  return [
    rule.expression?.passWhen,
    rule.expression?.observe,
    rule.lookupTable?.categories,
    rule.lookupTable?.qualifications,
    ...Object.values(rule.judgement?.state ?? {}),
    ...expressionsOf(rule).flatMap(feelConditionsIn),
  ].filter((expression): expression is string => expression !== undefined)
}

type JudgementPassWhen = NonNullable<RuleDefinition['judgement']>['passWhen']

function thresholdOf(passWhen: Exclude<JudgementPassWhen, { choiceIn: unknown }>): number | string {
  if ('probabilityAtLeast' in passWhen) return passWhen.probabilityAtLeast
  if ('probabilityAtMost' in passWhen) return passWhen.probabilityAtMost
  if ('confidenceAtLeast' in passWhen) return passWhen.confidenceAtLeast
  return passWhen.selectChoicesAtLeast
}

function judgementThresholdParameter(rule: RuleDefinition): string[] {
  const passWhen = rule.judgement?.passWhen
  if (!passWhen || 'choiceIn' in passWhen) return []
  const threshold = thresholdOf(passWhen)
  return typeof threshold === 'string' ? [threshold] : []
}

function feelIssues(rule: RuleDefinition): ValidationIssue[] {
  const declared = new Set(rule.parameters)
  const thresholdIssues = judgementThresholdParameter(rule)
    .filter((name) => !declared.has(name))
    .map((name) => ({
      code: 'UNDECLARED_PARAMETER' as const,
      ruleId: rule.ruleId,
      message: `passWhen reads ${name} which is not in parameters`,
      validValues: [...declared],
    }))
  return [
    ...thresholdIssues,
    ...feelExpressionsOf(rule).flatMap((expression): ValidationIssue[] => {
      const syntaxError = feelSyntaxError(expression)
      const undeclared = parametersReferencedBy(expression).filter((name) => !declared.has(name))
      return [
        ...(syntaxError
          ? [
              {
                code: 'EXPRESSION_SYNTAX' as const,
                ruleId: rule.ruleId,
                message: `${expression}: ${syntaxError}`,
              },
            ]
          : []),
        ...undeclared.map((name) => ({
          code: 'UNDECLARED_PARAMETER' as const,
          ruleId: rule.ruleId,
          message: `${expression} reads params.${name} which is not in parameters`,
          validValues: [...declared],
        })),
      ]
    }),
  ]
}

function judgementIssues(rule: RuleDefinition): ValidationIssue[] {
  const judgement = rule.judgement
  if (!judgement) return []
  const issues: ValidationIssue[] = []
  const issue = (message: string, validValues?: string[]): ValidationIssue => ({
    code: 'EVALUATION_SHAPE',
    ruleId: rule.ruleId,
    message,
    ...(validValues ? { validValues } : {}),
  })
  const kind = judgement.question.kind
  const usesConfidence = 'confidenceAtLeast' in judgement.passWhen
  if (kind === 'open' && !usesConfidence) {
    issues.push(issue('an open question needs passWhen.confidenceAtLeast'))
  }
  if (kind === 'open' && !judgement.whenUncertain) {
    issues.push(issue('an open question needs whenUncertain'))
  }
  if (kind !== 'open' && usesConfidence) {
    issues.push(issue(`passWhen.confidenceAtLeast is only for open questions, not ${kind}`))
  }
  if (kind !== 'open' && judgement.whenUncertain) {
    issues.push(issue(`whenUncertain is only for open questions, not ${kind}`))
  }
  if (judgement.judge && !answersQuestionKind(declaredJudges[judgement.judge], kind)) {
    issues.push(
      issue(`judge ${judgement.judge} does not answer ${kind} questions`, judgesAnswering(kind)),
    )
  }
  if ('choiceIn' in judgement.passWhen) {
    const labels =
      judgement.question.kind === 'choice' ? Object.keys(judgement.question.options) : []
    issues.push(
      ...judgement.passWhen.choiceIn
        .filter((label) => !labels.includes(label))
        .map((label) => issue(`passWhen label ${label} is not an option of the question`)),
    )
  }
  return issues
}

function judgesAnswering(kind: QuestionKind): string[] {
  return Object.entries(declaredJudges)
    .filter(([, capabilities]) => answersQuestionKind(capabilities, kind))
    .map(([name]) => name)
}

function parameterIssues(
  rule: RuleDefinition,
  environment: ValidationEnvironment,
): ValidationIssue[] {
  return rule.parameters
    .filter((parameter) => !environment.policyParameters.has(parameter))
    .map((parameter) => ({
      code: 'MISSING_PARAMETER',
      ruleId: rule.ruleId,
      message: `policy parameter ${parameter} is not defined`,
      validValues: [...environment.policyParameters],
    }))
}

function applicabilityIssues(
  rule: RuleDefinition,
  constraints?: RuleConstraints,
): ValidationIssue[] {
  const missing: ValidationIssue[] =
    constraints?.requiresApplicability?.(rule.ruleId) &&
    Object.keys(rule.applicability ?? {}).length === 0
      ? [
          {
            code: 'MISSING_APPLICABILITY',
            ruleId: rule.ruleId,
            message: 'extension rules must declare applicability so they can be selected',
          },
        ]
      : []
  const unknown = Object.keys(rule.applicability ?? {})
    .filter(
      (dimension) =>
        constraints?.applicabilityDimensions &&
        !constraints.applicabilityDimensions.includes(dimension),
    )
    .map(
      (dimension): ValidationIssue => ({
        code: 'UNKNOWN_APPLICABILITY',
        ruleId: rule.ruleId,
        message: `unknown applicability dimension ${dimension}`,
        ...(constraints?.applicabilityDimensions
          ? { validValues: [...constraints.applicabilityDimensions] }
          : {}),
      }),
    )
  return [...missing, ...unknown]
}

function classifierLabels(ruleSet: RuleSet): string[] | undefined {
  const classifierId = ruleSet.selection?.classifierRuleId
  const classifier = ruleSet.rules.find((rule) => rule.ruleId === classifierId)
  const judgement = classifier?.judgement
  if (judgement?.question.kind !== 'choice' || !('selectChoicesAtLeast' in judgement.passWhen)) {
    return undefined
  }
  return Object.keys(judgement.question.options)
}

function selectionIssues(ruleSet: RuleSet, constraints?: RuleConstraints): ValidationIssue[] {
  const labels = classifierLabels(ruleSet)
  const classifierId = ruleSet.selection?.classifierRuleId
  const issue = (ruleId: RuleId | undefined, message: string): ValidationIssue => ({
    code: 'SELECTION',
    ...(ruleId ? { ruleId } : {}),
    message,
  })
  const classifierExists = ruleSet.rules.some((rule) => rule.ruleId === classifierId)
  const setIssues: ValidationIssue[] = []
  if (classifierId && !classifierExists)
    setIssues.push(issue(classifierId, 'the classifier rule does not exist'))
  if (classifierId && classifierExists && !labels)
    setIssues.push(
      issue(classifierId, 'the classifier must be a choice question that selects choices'),
    )
  const classifier = ruleSet.rules.find((rule) => rule.ruleId === classifierId)
  if (classifier && classifier.scope !== ruleSet.selection?.scope)
    setIssues.push(issue(classifierId, 'classifier scope does not match selection scope'))
  return [
    ...setIssues,
    ...ruleSet.rules.flatMap((rule) => {
      const dimension = ruleSet.selection?.dimension ?? constraints?.classification?.dimension
      const groups = dimension ? rule.applicability?.[dimension] : undefined
      if (!groups) return []
      if (!classifierId || !labels) {
        return [issue(rule.ruleId, 'classification selection needs a rule set classifier')]
      }
      return [
        ...(rule.dependsOn.includes(classifierId)
          ? []
          : [issue(rule.ruleId, `classification selection must depend on ${classifierId}`)]),
        ...groups
          .filter((group) => !labels.includes(group))
          .map((group) => issue(rule.ruleId, `${group} is not a label of ${classifierId}`)),
      ]
    }),
  ]
}

function rulesInCycles(rules: readonly RuleDefinition[]): RuleId[] {
  const known = new Set(rules.map((rule) => rule.ruleId))
  const remainingDependencies = new Map(
    rules.map((rule) => [rule.ruleId, new Set(rule.dependsOn.filter((id) => known.has(id)))]),
  )
  let progressed = true
  while (progressed) {
    progressed = false
    for (const [ruleId, dependencies] of remainingDependencies) {
      if (dependencies.size > 0) continue
      remainingDependencies.delete(ruleId)
      for (const other of remainingDependencies.values()) other.delete(ruleId)
      progressed = true
    }
  }
  return [...remainingDependencies.keys()]
}

function pairKey(categories: readonly [string, string]): string {
  return JSON.stringify([...categories].sort())
}

function lookupTableIssues(
  table: readonly LookupTableEntry[],
  categories?: readonly string[],
): ValidationIssue[] {
  const issues: ValidationIssue[] = []
  const outcomes = new Map<string, LookupTableEntry>()
  for (const entry of table) {
    if (categories && entry.categories.some((category) => !categories.includes(category))) {
      issues.push({
        code: 'LOOKUP_TABLE_CATEGORY',
        message: `${entry.categories.join('+')} contains an unknown category`,
      })
    }
    const key = pairKey(entry.categories)
    const existing = outcomes.get(key)
    if (
      existing &&
      (existing.outcome !== entry.outcome || existing.qualification !== entry.qualification)
    ) {
      issues.push({
        code: 'LOOKUP_TABLE_CONFLICT',
        message: `${entry.categories.join('+')} has conflicting outcomes`,
      })
    }
    outcomes.set(key, entry)
    if ((entry.outcome === 'requiresQualification') !== Boolean(entry.qualification)) {
      issues.push({
        code: 'LOOKUP_TABLE_QUALIFICATION',
        message: `${entry.categories.join('+')}: a qualification is required exactly when the outcome is requiresQualification`,
      })
    }
  }
  return [...issues, ...missingLookupTablePairs(outcomes, categories ?? [])]
}

function missingLookupTablePairs(
  outcomes: ReadonlyMap<string, LookupTableEntry>,
  categories: readonly string[],
): ValidationIssue[] {
  const issues: ValidationIssue[] = []
  for (const [index, first] of categories.entries()) {
    for (const second of categories.slice(index)) {
      const key = pairKey([first, second])
      if (!outcomes.has(key)) {
        issues.push({
          code: 'LOOKUP_TABLE_INCOMPLETE',
          message: `${first}+${second} has no lookup-table outcome`,
        })
      }
    }
  }
  return issues
}

export function validateRuleSet(
  document: unknown,
  environment: ValidationEnvironment,
): RuleSetValidation {
  const parsed = ruleSetSchema.safeParse(document)
  if (!parsed.success) {
    return {
      valid: false,
      issues: parsed.error.issues.map((issue) => ({
        code: 'SCHEMA',
        message: `${issue.path.join('.')}: ${issue.message}`,
      })),
    }
  }
  const ruleSet = parsed.data
  const scopeOf = new Map(ruleSet.rules.map((rule) => [rule.ruleId, rule.scope]))
  const seen = new Set<RuleId>()
  const duplicates = ruleSet.rules.flatMap((rule): ValidationIssue[] => {
    if (!seen.has(rule.ruleId)) {
      seen.add(rule.ruleId)
      return []
    }
    return [{ code: 'DUPLICATE_RULE', ruleId: rule.ruleId, message: 'rule is defined twice' }]
  })
  const cycles = rulesInCycles(ruleSet.rules).map(
    (ruleId): ValidationIssue => ({
      code: 'CYCLE',
      ruleId,
      message: 'rule is part of a dependency cycle',
    }),
  )
  const issues = [
    ...configurationIssues(ruleSet, environment.constraints),
    ...duplicates,
    ...ruleSet.rules.flatMap((rule) => [
      ...referenceIssues(rule, scopeOf, ruleSet.rootScope),
      ...domainIssues(rule, environment.constraints),
      ...evaluationIssues(rule, environment),
      ...parameterIssues(rule, environment),
      ...feelIssues(rule),
      ...judgementIssues(rule),
      ...applicabilityIssues(rule, environment.constraints),
    ]),
    ...cycles,
    ...selectionIssues(ruleSet, environment.constraints),
    ...lookupTableIssues(ruleSet.lookupTable, environment.constraints?.lookupTableCategories),
  ]
  return { valid: issues.length === 0, issues, ...(issues.length === 0 ? { ruleSet } : {}) }
}

function domainIssues(rule: RuleDefinition, constraints?: RuleConstraints): ValidationIssue[] {
  const entries: [string, readonly string[], readonly string[] | undefined][] = [
    ['owner', [rule.owner], constraints?.agents],
    ['scope', [rule.scope], constraints?.scopes],
    [
      'role',
      [
        ...(rule.humanGate?.steps.map((step) => step.requiredRole) ?? []),
        ...(rule.judgement?.whenUncertain ? [rule.judgement.whenUncertain.requiredRole] : []),
      ],
      constraints?.roles,
    ],
    ['invalidation', rule.invalidationTriggers, constraints?.invalidationTriggers],
  ]
  return entries.flatMap(([field, values, allowed]) =>
    values
      .filter((value) => allowed !== undefined && !allowed.includes(value))
      .map((value) => ({
        code: 'DOMAIN' as const,
        ruleId: rule.ruleId,
        message: `unknown ${field}: ${value}`,
        validValues: [...(allowed ?? [])],
      })),
  )
}

function configurationIssues(ruleSet: RuleSet, constraints?: RuleConstraints): ValidationIssue[] {
  const issues: ValidationIssue[] = []
  if (
    (constraints?.rootScope && constraints.rootScope !== ruleSet.rootScope) ||
    (constraints?.scopes && !constraints.scopes.includes(ruleSet.rootScope))
  ) {
    issues.push({
      code: 'DOMAIN',
      message: `unknown root scope: ${ruleSet.rootScope}`,
      validValues: constraints?.rootScope
        ? [constraints.rootScope]
        : [...(constraints?.scopes ?? [])],
    })
  }
  if (
    ruleSet.selection &&
    constraints?.scopes &&
    !constraints.scopes.includes(ruleSet.selection.scope)
  ) {
    issues.push({
      code: 'DOMAIN',
      message: `unknown classifier scope: ${ruleSet.selection.scope}`,
      validValues: [...constraints.scopes],
    })
  }
  return issues
}
