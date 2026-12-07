import { describe, expect, it } from 'vitest'
import { fromMaterialRule, toMaterialRule } from './material-format.js'

const materialJudgement = {
  ruleId: 'R18',
  evaluator: { kind: 'semantic', ref: 'R18' },
  semantic: { promptVersion: '1', state: {} },
  parameters: [],
}
const contractJudgement = {
  ruleId: 'R18',
  evaluation: { kind: 'judgement', ref: 'R18' },
  judgement: { promptVersion: '1', state: {} },
  parameters: [],
}

describe('material rule translation', () => {
  it('translates a material judgement rule to the contract shape', () => {
    expect(fromMaterialRule(materialJudgement)).toEqual(contractJudgement)
  })

  it('translates the decisionTable kind to lookupTable and leaves other kinds alone', () => {
    expect(
      fromMaterialRule({ ruleId: 'R30', evaluator: { kind: 'decisionTable', ref: 'R30' } }),
    ).toEqual({ ruleId: 'R30', evaluation: { kind: 'lookupTable', ref: 'R30' } })
    expect(
      fromMaterialRule({ ruleId: 'R01', evaluator: { kind: 'expression', ref: 'R01' } }),
    ).toEqual({ ruleId: 'R01', evaluation: { kind: 'expression', ref: 'R01' } })
  })

  it('passes a rule already in contract shape through unchanged', () => {
    expect(fromMaterialRule(contractJudgement)).toEqual(contractJudgement)
  })

  it('keeps key order, so a rewritten material file has no spurious diff', () => {
    expect(Object.keys(fromMaterialRule(materialJudgement) as object)).toEqual(
      Object.keys(contractJudgement),
    )
  })

  it('leaves values that are not rules for validation to report', () => {
    expect(fromMaterialRule(null)).toBeNull()
    expect(fromMaterialRule('R01')).toBe('R01')
  })

  it('round-trips back to the material shape', () => {
    expect(toMaterialRule(contractJudgement)).toEqual(materialJudgement)
    expect(toMaterialRule(fromMaterialRule(materialJudgement))).toEqual(materialJudgement)
  })
})
