import { type CheckScope, canonicalJson as canonicalJsonOf } from '@durable-jev/contracts'
import { scopeKey as scopeKeyOf } from '@durable-jev/rule-engine'

/**
 * The stable text of a scope, such as `cargoItem:ITEM-1`; the key under which a rule result for
 * that scope is stored. Domain code uses it to match its own rows to rule scopes.
 */
export function scopeKey(scope: CheckScope): string {
  return scopeKeyOf(scope)
}

/**
 * Serializes a JSON value with object keys in sorted order, so equal values give equal text.
 * Domain code uses it to build operation ids and request hashes that do not depend on key order.
 */
export function canonicalJson(value: unknown): string {
  return canonicalJsonOf(value)
}
