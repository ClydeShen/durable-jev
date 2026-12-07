import type * as api from '@durable-jev/agent-api'
import type { AgentSummary } from '@durable-jev/agent-core'
import type * as contracts from '@durable-jev/contracts'
import type * as ruleEngine from '@durable-jev/rule-engine'
import { describe, expect, it } from 'vitest'

type Expression = NonNullable<ruleEngine.RuleDefinition['combiner']>
type HumanGate = NonNullable<ruleEngine.RuleDefinition['humanGate']>

/** True only when A and B are the same type. */
type Equal<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false
/** True when every A is also a B. */
type Extends<A, B> = [A] extends [B] ? true : false
/** Fails `tsc` unless the type argument is `true`. */
const assertTrue = <_T extends true>() => undefined

/**
 * The published API mirrors some internal types so that it needs no import of them. These
 * assertions fail `tsc` when either side changes alone.
 */
describe('published API contract', () => {
  it('names the same values as the rule core', () => {
    assertTrue<Equal<api.CheckStatus, contracts.CheckStatus>>()
    assertTrue<Equal<api.EvaluationKind, contracts.EvaluationKind>>()
    assertTrue<Equal<api.Role, contracts.Role>>()
    assertTrue<Equal<api.HumanTaskStatus, contracts.HumanTask['status']>>()
    assertTrue<Equal<api.ApprovalMode, contracts.ApprovalMode>>()
    expect(true).toBe(true)
  })

  it('describes every internal shape it mirrors, in both directions', () => {
    assertTrue<Extends<contracts.CheckScope, api.CheckScope>>()
    assertTrue<Extends<contracts.HumanTask, api.HumanTask>>()
    assertTrue<Extends<api.HumanTask, contracts.HumanTask>>()
    assertTrue<Extends<ruleEngine.RuleOutcome, api.RuleOutcome>>()
    assertTrue<Extends<Omit<api.RuleOutcome, 'scope'>, Omit<ruleEngine.RuleOutcome, 'scope'>>>()
    assertTrue<Extends<Expression, api.RuleExpression>>()
    assertTrue<Extends<api.RuleExpression, Expression>>()
    assertTrue<Extends<HumanGate, api.HumanGate>>()
    assertTrue<Extends<api.HumanGate, HumanGate>>()
    assertTrue<Extends<ruleEngine.JudgementRule, api.JudgementCheck>>()
    assertTrue<Extends<Pick<ruleEngine.RuleDefinition, keyof api.RuleCheck>, api.RuleCheck>>()
    expect(true).toBe(true)
  })

  it('carries an agent summary with its domain, rule packs and evaluation kinds', () => {
    type WireSummary = NonNullable<api.AgentStatus['summary']>
    assertTrue<Equal<AgentSummary['domain'], WireSummary['domain']>>()
    assertTrue<Equal<AgentSummary['rulePacks'], WireSummary['rulePacks']>>()
    assertTrue<Equal<AgentSummary['evaluationKinds'], WireSummary['evaluationKinds']>>()
    assertTrue<Extends<AgentSummary, WireSummary>>()
    expect(true).toBe(true)
  })
})
