import type * as api from '@durable-jev/agent-api'
import type * as contracts from '@durable-jev/contracts'
import { describe, expect, it } from 'vitest'

type Equal<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false
const assertTrue = <_T extends true>() => undefined

describe('published API value sets', () => {
  it('names the same values as the rule core, so a new status no case produces still fails tsc', () => {
    assertTrue<Equal<api.CheckStatus, contracts.CheckStatus>>()
    assertTrue<Equal<api.EvaluationKind, contracts.EvaluationKind>>()
    assertTrue<Equal<api.Role, contracts.Role>>()
    assertTrue<Equal<api.HumanTask['status'], contracts.HumanTask['status']>>()
    assertTrue<Equal<NonNullable<api.RuleCheck['humanGate']>['mode'], contracts.ApprovalMode>>()
    assertTrue<Equal<api.JudgeName, contracts.JudgeName>>()
    assertTrue<Equal<api.QuestionKind, contracts.QuestionKind>>()
    assertTrue<
      Equal<NonNullable<api.RuleCheck['judgement']>['question']['kind'], contracts.QuestionKind>
    >()
    assertTrue<
      Equal<NonNullable<NonNullable<api.RuleCheck['judgement']>['judge']>, contracts.JudgeName>
    >()
    expect(true).toBe(true)
  })
})
