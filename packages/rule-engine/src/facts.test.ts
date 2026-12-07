import { describe, expect, it } from 'vitest'
import { scopeKey } from './facts.js'

describe('scopeKey', () => {
  it.each([
    [{ kind: 'order' }, 'order'],
    [{ kind: 'cargoItem', cargoItemId: 'ITEM-1' }, 'cargoItem:ITEM-1'],
    [{ kind: 'leg', legId: 'L1' }, 'leg:L1'],
    [{ kind: 'line', entityId: 'a b/c' }, 'line:a%20b%2Fc'],
  ])('keeps the key of %j as %s', (scope, key) => {
    expect(scopeKey(scope)).toBe(key)
  })

  it('joins several identifiers in name order, whatever the property order', () => {
    expect(scopeKey({ kind: 'slot', row: 'r1', bay: 'b:2' })).toBe('slot:b%3A2:r1')
    expect(scopeKey({ kind: 'slot', bay: 'b:2', row: 'r1' })).toBe('slot:b%3A2:r1')
  })
})
