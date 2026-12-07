import { describe, expect, it } from 'vitest'
import { materialCaseStatusSchema } from './case-file.js'

describe('materialCaseStatusSchema', () => {
  it.each([
    ['READY_TO_DISPATCH', 'READY'],
    ['DISPATCHED', 'COMPLETED'],
    ['AWAITING_HUMAN', 'AWAITING_HUMAN'],
    ['ON_HOLD', 'ON_HOLD'],
  ])('reads the material word %s as the case status %s', (word, status) => {
    expect(materialCaseStatusSchema.parse(word)).toBe(status)
  })

  it('rejects a word that is neither a case status nor a material word', () => {
    expect(() => materialCaseStatusSchema.parse('SHIPPED')).toThrow()
  })
})
