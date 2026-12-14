import { describe, expect, it } from 'vitest'
import { evaluateLookupTable } from './lookup-table.js'
import type { LookupTableEntry } from './rule-definition.js'

const table: LookupTableEntry[] = [
  { categories: ['general', 'coldChain'], outcome: 'allowed' },
  { categories: ['general', 'controlled'], outcome: 'forbidden' },
  {
    categories: ['coldChain', 'controlled'],
    outcome: 'requiresQualification',
    qualification: 'CTRL-COLD',
  },
]

describe('evaluateLookupTable', () => {
  it('keeps domain category names distinct when they contain separators', () => {
    const separated: LookupTableEntry[] = [
      { categories: ['a+b', 'c'], outcome: 'allowed' },
      { categories: ['a', 'b+c'], outcome: 'forbidden' },
    ]
    expect(evaluateLookupTable(separated, ['a+b', 'c'], []).status).toBe('PASS')
    expect(evaluateLookupTable(separated, ['a', 'b+c'], []).status).toBe('FAIL')
  })

  it('allows permitted combinations', () => {
    expect(evaluateLookupTable(table, ['general', 'coldChain', 'general'], [])).toEqual({
      status: 'PASS',
      observedValue: [],
    })
  })

  it('names forbidden combinations and missing qualifications', () => {
    expect(
      evaluateLookupTable(table, ['controlled', 'general'], ['CTRL-COLD']).observedValue,
    ).toEqual(['controlled+general forbidden'])
    expect(evaluateLookupTable(table, ['controlled', 'coldChain'], [])).toEqual({
      status: 'FAIL',
      observedValue: ['coldChain+controlled needs CTRL-COLD'],
    })
    expect(evaluateLookupTable(table, ['controlled', 'coldChain'], ['CTRL-COLD']).status).toBe(
      'PASS',
    )
  })

  it('is unknown without the categories', () => {
    expect(evaluateLookupTable(table, null, []).status).toBe('UNKNOWN')
  })
})
