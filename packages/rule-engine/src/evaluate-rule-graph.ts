import {
  type CheckScope,
  type CheckStatus,
  checkScopeSchema,
  checkStatusSchema,
  type EvaluationKind,
  isPendingCheckStatus,
  type RuleId,
  ruleIdSchema,
} from '@durable-jev/contracts'
import { z } from 'zod'
import { combineAllOf, type Outcome, outcome } from './combinators.js'
import { type ExpressionContext, evaluateExpression } from './evaluate-expression.js'
import { type CollectionScope, type Expression, referencedRules } from './expression.js'
import {
  assertFactScopes,
  type CaseFacts,
  type Facts,
  factsInScope,
  factValue,
  scopeKey,
  scopeMembers,
} from './facts.js'
import {
  evaluateFeel,
  feelContext,
  feelInputs,
  judgementState,
  type PolicyParameters,
  statusOfPredicate,
} from './feel.js'
import { ruleInputFingerprint } from './fingerprint.js'
import { evaluateLookupTable } from './lookup-table.js'
import type { LookupTableEntry, RuleDefinition, RuleScope, RuleSet } from './rule-definition.js'
import { RuleIndex, type SelectionDecision, type SelectionProfile } from './rule-selection.js'

export interface LeafEvaluation {
  status: CheckStatus
  observedValue?: unknown
}

export interface LeafInput {
  rule: RuleDefinition
  scope: CheckScope
  facts: CaseFacts
  scopeFacts: Facts
  parameters: PolicyParameters
  inputFingerprint: string
  previous?: RuleOutcome
  resultOf(ruleId: RuleId): RuleOutcome | undefined
  holds(expression: Expression): Outcome
}

export type LeafEvaluator = (input: LeafInput) => LeafEvaluation | Promise<LeafEvaluation>

export const ruleOutcomeSchema = z.object({
  ruleId: ruleIdSchema,
  scope: checkScopeSchema,
  status: checkStatusSchema,
  observedValue: z.unknown().optional(),
  blockedBy: z.array(ruleIdSchema),
  inputFingerprint: z.string().min(1),
  reused: z.boolean().optional(),
  invalidatedBy: z.string().optional(),
  error: z.string().optional(),
  /** Set when rule selection filtered this extension rule out without evaluating it. */
  filtered: z.literal(true).optional(),
})
export type RuleOutcome = z.infer<typeof ruleOutcomeSchema>

export interface EvaluationEnvironment {
  evaluators: ReadonlyMap<string, LeafEvaluator>
  parameters: PolicyParameters
}

export interface EvaluationOptions {
  previous?: readonly RuleOutcome[]
  reusableKinds?: readonly EvaluationKind[]
  executes?(rule: RuleDefinition): boolean
  provided?: readonly RuleOutcome[]
}

const outcomeKey = (result: { ruleId: RuleId; scope: CheckScope }) =>
  `${result.ruleId}@${scopeKey(result.scope)}`

function providedOutcome(
  provided: ReadonlyMap<string, RuleOutcome>,
  ruleId: RuleId,
  scope: CheckScope,
): RuleOutcome {
  return (
    provided.get(outcomeKey({ ruleId, scope })) ?? {
      ruleId,
      scope,
      status: 'UNKNOWN',
      blockedBy: [],
      inputFingerprint: 'unreported',
    }
  )
}

export interface RuleGraphEvaluation {
  outcomes: RuleOutcome[]
  escalations: { ruleId: RuleId; scope: CheckScope }[]
  outcomeOf(ruleId: RuleId, scope?: CheckScope): RuleOutcome | undefined
}

function topologicalOrder(rules: readonly RuleDefinition[]): RuleDefinition[] {
  const byId = new Map(rules.map((rule) => [rule.ruleId, rule]))
  const ordered: RuleDefinition[] = []
  const visited = new Set<RuleId>()
  const visit = (rule: RuleDefinition) => {
    if (visited.has(rule.ruleId)) return
    visited.add(rule.ruleId)
    for (const dependency of rule.dependsOn) {
      const upstream = byId.get(dependency)
      if (upstream) visit(upstream)
    }
    ordered.push(rule)
  }
  for (const rule of rules) visit(rule)
  return ordered
}

class GraphState implements ExpressionContext {
  get rootScope(): CheckScope {
    return this.facts.root.scope
  }
  private readonly results = new Map<string, RuleOutcome>()
  private readonly scopeOfRule: ReadonlyMap<RuleId, RuleScope>

  constructor(
    rules: readonly RuleDefinition[],
    readonly facts: CaseFacts,
    private readonly parameters: PolicyParameters,
    readonly lookupTable: readonly LookupTableEntry[],
  ) {
    this.scopeOfRule = new Map(rules.map((rule) => [rule.ruleId, rule.scope]))
  }

  record(result: RuleOutcome) {
    this.results.set(`${result.ruleId}@${scopeKey(result.scope)}`, result)
  }

  all(): RuleOutcome[] {
    return [...this.results.values()]
  }

  resultOf(ruleId: RuleId, scope: CheckScope): RuleOutcome | undefined {
    const target = this.scopeOfRule.get(ruleId)
    const root = this.facts.root.scope
    const resolved: CheckScope = target === root.kind ? root : scope
    if (target !== root.kind && target !== scope.kind) return undefined
    return this.results.get(`${ruleId}@${scopeKey(resolved)}`)
  }

  statusOf(ruleId: RuleId, scope: CheckScope): CheckStatus {
    return this.resultOf(ruleId, scope)?.status ?? 'UNKNOWN'
  }

  observedValueOf(ruleId: RuleId, scope: CheckScope): unknown {
    return this.resultOf(ruleId, scope)?.observedValue
  }

  feel(expression: string, scope: CheckScope): unknown {
    return evaluateFeel(expression, feelContext(this.facts, scope, this.parameters))
  }

  private factOf(path: string, scope: CheckScope): unknown {
    const source = Object.hasOwn(this.facts.context, path.split('.')[0] ?? '')
      ? this.facts.context
      : (factsInScope(this.facts, scope)?.facts ?? {})
    return factValue(source, path)
  }

  membersOf(scope: CollectionScope): CheckScope[] {
    return scopeMembers(this.facts, scope)
  }

  dependencyFingerprints(ruleId: RuleId, scope: CheckScope): string[] {
    const target = this.scopeOfRule.get(ruleId)
    if (target === undefined) return []
    const scopes =
      target === this.facts.root.scope.kind || target === scope.kind
        ? [scope]
        : scopeMembers(this.facts, target)
    return scopes.map((member) => this.resultOf(ruleId, member)?.inputFingerprint ?? 'missing')
  }

  private inputsOf(rule: RuleDefinition, scope: CheckScope): Record<string, unknown> {
    const feelSources = [
      rule.expression?.passWhen,
      rule.expression?.observe,
      rule.lookupTable?.categories,
      rule.lookupTable?.qualifications,
    ].filter((source): source is string => source !== undefined)
    if (feelSources.length > 0) {
      return feelInputs(feelSources, feelContext(this.facts, scope, this.parameters))
    }
    if (rule.judgement) {
      return judgementState(rule.judgement.state, feelContext(this.facts, scope, this.parameters))
    }
    return Object.fromEntries(rule.inputPaths.map((path) => [path, this.factOf(path, scope)]))
  }

  fingerprintOf(rule: RuleDefinition, scope: CheckScope): string {
    return ruleInputFingerprint({
      ruleId: rule.ruleId,
      ruleVersion: rule.version,
      scopeKey: scopeKey(scope),
      inputs: this.inputsOf(rule, scope),
      entityVersions: Object.fromEntries(
        rule.invalidationTriggers.map((trigger) => [trigger, this.facts.entityVersions[trigger]]),
      ),
      upstream: Object.fromEntries(
        rule.dependsOn.map((dependency) => [
          dependency,
          this.dependencyFingerprints(dependency, scope),
        ]),
      ),
    })
  }

  dependencyOutcome(ruleId: RuleId, scope: CheckScope): Outcome {
    const target = this.scopeOfRule.get(ruleId)
    if (target === undefined) return outcome('ERROR')
    if (target === this.facts.root.scope.kind || target === scope.kind) {
      const status = this.statusOf(ruleId, scope)
      return outcome(status, isPendingCheckStatus(status) ? [ruleId] : [])
    }
    return combineAllOf(
      scopeMembers(this.facts, target).map((member) => {
        const status = this.statusOf(ruleId, member)
        return outcome(status, isPendingCheckStatus(status) ? [ruleId] : [])
      }),
    )
  }
}

function blockingDependencies(
  rule: RuleDefinition,
  scope: CheckScope,
  state: GraphState,
): RuleId[] {
  const handledByApplicability = new Set(rule.appliesWhen ? referencedRules(rule.appliesWhen) : [])
  return rule.dependsOn.filter((dependency) => {
    if (handledByApplicability.has(dependency)) return false
    const { status } = state.dependencyOutcome(dependency, scope)
    return status !== 'PASS' && status !== 'NOT_APPLICABLE'
  })
}

function evaluateExpressionRule(
  rule: RuleDefinition,
  scope: CheckScope,
  state: GraphState,
  parameters: PolicyParameters,
): LeafEvaluation {
  const expression = rule.expression
  if (!expression) throw new Error(`${rule.ruleId} has no expression`)
  const context = feelContext(state.facts, scope, parameters)
  return {
    status: statusOfPredicate(evaluateFeel(expression.passWhen, context)),
    ...(expression.observe ? { observedValue: evaluateFeel(expression.observe, context) } : {}),
  }
}

interface RuleInstanceInputs {
  inputFingerprint: string
  previous?: RuleOutcome
}

function runLeaf(
  rule: RuleDefinition,
  scope: CheckScope,
  state: GraphState,
  environment: EvaluationEnvironment,
  instance: RuleInstanceInputs,
): LeafEvaluation | Promise<LeafEvaluation> {
  if (rule.evaluation.kind === 'expression') {
    return evaluateExpressionRule(rule, scope, state, environment.parameters)
  }
  if (rule.evaluation.kind === 'lookupTable') {
    if (!rule.lookupTable) throw new Error(`${rule.ruleId} has no lookup table`)
    return evaluateLookupTable(
      state.lookupTable,
      state.feel(rule.lookupTable.categories, scope),
      state.feel(rule.lookupTable.qualifications, scope),
    )
  }
  const evaluator = environment.evaluators.get(rule.evaluation.ref)
  if (!evaluator) throw new Error(`no evaluator ${rule.evaluation.ref}`)
  return evaluator({
    rule,
    scope,
    facts: state.facts,
    scopeFacts: factsInScope(state.facts, scope)?.facts ?? {},
    parameters: environment.parameters,
    inputFingerprint: instance.inputFingerprint,
    ...(instance.previous ? { previous: instance.previous } : {}),
    resultOf: (ruleId) => state.resultOf(ruleId, scope),
    holds: (expression) => evaluateExpression(expression, state, scope),
  })
}

async function evaluateLeaf(
  rule: RuleDefinition,
  scope: CheckScope,
  state: GraphState,
  environment: EvaluationEnvironment,
  instance: RuleInstanceInputs,
): Promise<Omit<RuleOutcome, 'inputFingerprint'>> {
  try {
    const evaluation = await runLeaf(rule, scope, state, environment, instance)
    return { ruleId: rule.ruleId, scope, blockedBy: [], ...evaluation }
  } catch (error) {
    return { ruleId: rule.ruleId, scope, status: 'ERROR', blockedBy: [], error: String(error) }
  }
}

async function evaluateRuleInstance(
  rule: RuleDefinition,
  scope: CheckScope,
  state: GraphState,
  environment: EvaluationEnvironment,
  instance: RuleInstanceInputs,
): Promise<Omit<RuleOutcome, 'inputFingerprint'>> {
  if (rule.appliesWhen) {
    const applicability = evaluateExpression(rule.appliesWhen, state, scope)
    if (applicability.status === 'FAIL' || applicability.status === 'NOT_APPLICABLE') {
      return { ruleId: rule.ruleId, scope, status: 'NOT_APPLICABLE', blockedBy: [] }
    }
    if (applicability.status !== 'PASS') {
      return {
        ruleId: rule.ruleId,
        scope,
        status: applicability.status === 'ERROR' ? 'ERROR' : 'BLOCKED_DEPENDENCY',
        blockedBy: applicability.blockedBy,
      }
    }
  }
  if (rule.combiner) {
    const combined = evaluateExpression(rule.combiner, state, scope)
    return { ruleId: rule.ruleId, scope, status: combined.status, blockedBy: combined.blockedBy }
  }
  const blockedBy = blockingDependencies(rule, scope, state)
  if (blockedBy.length > 0) {
    return { ruleId: rule.ruleId, scope, status: 'BLOCKED_DEPENDENCY', blockedBy }
  }
  return evaluateLeaf(rule, scope, state, environment, instance)
}

const indexes = new WeakMap<RuleSet, RuleIndex>()

function indexOf(ruleSet: RuleSet): RuleIndex {
  const existing = indexes.get(ruleSet)
  if (existing) return existing
  const index = new RuleIndex(ruleSet.rules)
  indexes.set(ruleSet, index)
  return index
}

function selectionProfile(ruleSet: RuleSet, state: GraphState): SelectionProfile {
  if (!ruleSet.selection) return state.facts.selection ?? {}
  const { classifierRuleId, scope, dimension } = ruleSet.selection
  const classifications = scopeMembers(state.facts, scope).map((member) =>
    state.resultOf(classifierRuleId, member),
  )
  const decided =
    classifications.length > 0 && classifications.every((result) => result?.status === 'PASS')
  return {
    ...state.facts.selection,
    [dimension]: decided
      ? new Set(classifications.flatMap((result) => result?.observedValue as string[]))
      : undefined,
  }
}

function selectionOutcome(
  rule: RuleDefinition,
  scope: CheckScope,
  decision: Exclude<SelectionDecision, 'selected'>,
  classifier: RuleId | undefined,
): RuleOutcome {
  return decision === 'filtered'
    ? {
        ruleId: rule.ruleId,
        scope,
        status: 'NOT_APPLICABLE',
        blockedBy: [],
        inputFingerprint: 'filtered',
        filtered: true,
      }
    : {
        ruleId: rule.ruleId,
        scope,
        status: 'BLOCKED_DEPENDENCY',
        blockedBy: classifier ? [classifier] : [],
        inputFingerprint: 'awaiting-classification',
      }
}

const defaultReusableKinds: readonly EvaluationKind[] = [
  'expression',
  'code',
  'lookupTable',
  'judgement',
]

function reusableOutcome(
  previous: RuleOutcome | undefined,
  fingerprint: string,
): RuleOutcome | undefined {
  if (!previous || previous.inputFingerprint !== fingerprint) return undefined
  if (previous.status === 'INVALIDATED' || previous.status === 'ERROR') return undefined
  if (previous.status === 'WAITING_HUMAN') return undefined
  const { invalidatedBy: _invalidatedBy, ...kept } = previous
  return { ...kept, reused: true }
}

function sameInputs(earlier: RuleOutcome | undefined, fingerprint: string): earlier is RuleOutcome {
  return (
    earlier?.inputFingerprint === fingerprint &&
    earlier.status !== 'INVALIDATED' &&
    earlier.status !== 'ERROR'
  )
}

export async function evaluateRuleGraph(
  ruleSet: RuleSet,
  facts: CaseFacts,
  environment: EvaluationEnvironment,
  options: EvaluationOptions = {},
): Promise<RuleGraphEvaluation> {
  assertFactScopes(facts, ruleSet.rootScope)
  const state = new GraphState(ruleSet.rules, facts, environment.parameters, ruleSet.lookupTable)
  const escalations: RuleGraphEvaluation['escalations'] = []
  const previous = new Map((options.previous ?? []).map((result) => [outcomeKey(result), result]))
  const provided = new Map((options.provided ?? []).map((result) => [outcomeKey(result), result]))
  const executes = options.executes ?? (() => true)
  const reusableKinds = new Set(options.reusableKinds ?? defaultReusableKinds)
  const index = indexOf(ruleSet)
  for (const rule of topologicalOrder(ruleSet.rules)) {
    const selection =
      rule.applicability && executes(rule)
        ? index.decide(rule.ruleId, selectionProfile(ruleSet, state))
        : 'selected'
    const results = await Promise.all(
      scopeMembers(facts, rule.scope).map(async (scope): Promise<RuleOutcome> => {
        if (!executes(rule)) return providedOutcome(provided, rule.ruleId, scope)
        if (selection !== 'selected') {
          return selectionOutcome(rule, scope, selection, ruleSet.selection?.classifierRuleId)
        }
        const inputFingerprint = state.fingerprintOf(rule, scope)
        const earlier = previous.get(outcomeKey({ ruleId: rule.ruleId, scope }))
        const reused = reusableKinds.has(rule.evaluation.kind)
          ? reusableOutcome(earlier, inputFingerprint)
          : undefined
        if (reused) return reused
        const result = await evaluateRuleInstance(rule, scope, state, environment, {
          inputFingerprint,
          ...(sameInputs(earlier, inputFingerprint) ? { previous: earlier } : {}),
        })
        return { ...result, inputFingerprint }
      }),
    )
    for (const result of results) {
      state.record(result)
      if (result.status === 'UNKNOWN' && rule.unknownPolicy === 'escalateToHuman') {
        escalations.push({ ruleId: rule.ruleId, scope: result.scope })
      }
    }
  }
  const executed = new Set(ruleSet.rules.filter(executes).map((rule) => rule.ruleId))
  return {
    outcomes: state.all().filter((result) => executed.has(result.ruleId)),
    escalations,
    outcomeOf: (ruleId, scope = facts.root.scope) => state.resultOf(ruleId, scope),
  }
}
