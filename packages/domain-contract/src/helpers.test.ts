import { describe, expect, it } from 'vitest'
import { canonicalJson, scopeKey } from './index.js'

describe('helpers for domain code', () => {
  it('keys a scope the way the rule core stores it', () => {
    expect(scopeKey({ kind: 'cargoItem', cargoItemId: 'ITEM-1' })).toBe('cargoItem:ITEM-1')
    expect(scopeKey({ kind: 'order' })).toBe('order')
  })

  it('serializes equal values to equal text regardless of key order', () => {
    expect(canonicalJson({ b: 1, a: [2, { d: 1, c: 2 }] })).toBe(
      canonicalJson({ a: [2, { c: 2, d: 1 }], b: 1 }),
    )
  })
})
