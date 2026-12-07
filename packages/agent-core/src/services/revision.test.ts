import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { applyRevision } from './revision.js'

const schema = z.object({
  caseId: z.string(),
  caseRevision: z.number(),
  note: z.string().optional(),
  nested: z.object({ a: z.number(), b: z.number().optional() }),
  list: z.array(z.number()),
})
const original = { caseId: 'C', caseRevision: 1, note: 'x', nested: { a: 1, b: 2 }, list: [1, 2] }

describe('applyRevision', () => {
  it('merges nested objects and replaces arrays', () => {
    expect(applyRevision(original, { nested: { a: 5 }, list: [9] }, schema.parse)).toEqual({
      ...original,
      nested: { a: 5, b: 2 },
      list: [9],
    })
  })

  it('deletes a key patched with null', () => {
    const revised = applyRevision(original, { note: null, nested: { b: null } }, schema.parse)
    expect(revised).toEqual({ caseId: 'C', caseRevision: 1, nested: { a: 1 }, list: [1, 2] })
    expect('note' in revised).toBe(false)
  })

  it('does not change the input', () => {
    applyRevision(original, { nested: { a: 5 } }, schema.parse)
    expect(original.nested).toEqual({ a: 1, b: 2 })
  })

  it('throws when the merged case fails the schema', () => {
    expect(() => applyRevision(original, { caseRevision: 'two' }, schema.parse)).toThrow()
  })
})
