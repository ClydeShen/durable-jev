import type { QuestionKind } from '@durable-jev/contracts'
import { describe, expect, it } from 'vitest'
import type { JudgementRule } from './rule-definition.js'

type Equal<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false
const assertTrue = <_T extends true>() => undefined

describe('judgement rule contract', () => {
  it('asks the question kinds the contracts declare', () => {
    assertTrue<Equal<JudgementRule['question']['kind'], QuestionKind>>()
    expect(true).toBe(true)
  })
})
