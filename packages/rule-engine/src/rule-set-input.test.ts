import { describe, expect, it } from 'vitest'
import { ruleSetInput } from './rule-set-input.js'

describe('ruleSetInput', () => {
  it('fills the root scope, lets the selection win over the classification and keeps the rest', () => {
    const input = ruleSetInput(
      { version: 'v1', rules: [], selection: { scope: 'order', dimension: 'band' } },
      { rootScope: 'case', classification: { scope: 'case', dimension: 'band' } },
    )
    expect(input).toEqual({
      rootScope: 'case',
      version: 'v1',
      rules: [],
      selection: { scope: 'order', dimension: 'band' },
    })
  })

  it('lets the document root scope win and omits an absent selection', () => {
    expect(ruleSetInput({ rootScope: 'order', rules: [] }, { rootScope: 'case' })).toEqual({
      rootScope: 'order',
      rules: [],
    })
  })

  it('translates material rules and mixingMatrix to lookupTable when lookupTable is absent', () => {
    const table = [{ categories: ['a', 'a'], outcome: 'allowed' }]
    expect(ruleSetInput({ rootScope: 'order', rules: [], mixingMatrix: table }, {})).toEqual({
      rootScope: 'order',
      rules: [],
      lookupTable: table,
    })
  })

  it('returns a document that is not an object unchanged', () => {
    expect(ruleSetInput('nope', {})).toBe('nope')
  })
})
