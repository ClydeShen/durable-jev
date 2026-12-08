import { describe, expect, it } from 'vitest'
import { documentMatchQuestion } from './fixtures.js'
import { judgeInputHash } from './input-hash.js'

describe('judgeInputHash', () => {
  it('ignores key order and changes with the state', () => {
    const hash = judgeInputHash(documentMatchQuestion, { a: 1, b: { c: 2, d: 3 } })
    expect(judgeInputHash(documentMatchQuestion, { b: { d: 3, c: 2 }, a: 1 })).toBe(hash)
    expect(judgeInputHash(documentMatchQuestion, { a: 1, b: { c: 2, d: 4 } })).not.toBe(hash)
  })

  it('covers open questions', () => {
    const open = {
      kind: 'open',
      questionId: 'q',
      promptVersion: 'v1',
      text: 'Is it fine?',
    } as const
    const hash = judgeInputHash(open, { a: 1 })
    expect(judgeInputHash({ ...open, text: 'Is it broken?' }, { a: 1 })).not.toBe(hash)
    expect(judgeInputHash({ ...open, promptVersion: 'v2' }, { a: 1 })).not.toBe(hash)
    expect(judgeInputHash(open, { a: 2 })).not.toBe(hash)
    expect(
      judgeInputHash(
        { kind: 'noul', questionId: 'q', promptVersion: 'v1', text: 'Is it fine?' },
        { a: 1 },
      ),
    ).not.toBe(hash)
  })
})
