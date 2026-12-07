import { describe, expect, it } from 'vitest'
import { documentMatchQuestion } from './fixtures.js'
import { judgeInputHash } from './input-hash.js'

describe('judgeInputHash', () => {
  it('ignores key order and changes with the state', () => {
    const hash = judgeInputHash(documentMatchQuestion, { a: 1, b: { c: 2, d: 3 } })
    expect(judgeInputHash(documentMatchQuestion, { b: { d: 3, c: 2 }, a: 1 })).toBe(hash)
    expect(judgeInputHash(documentMatchQuestion, { a: 1, b: { c: 2, d: 4 } })).not.toBe(hash)
  })
})
