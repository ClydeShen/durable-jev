import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { type CheckScope, scopeKey } from '@durable-jev/domain-contract'
import { describe, expect, it } from 'vitest'
import { loadCaseCatalog } from './case-catalog.js'
import { factsOf } from './facts.js'

const materialsDirectory = fileURLToPath(new URL('../materials', import.meta.url))

function formerScopeKey(scope: CheckScope): string {
  if (scope.kind === 'cargoItem') return `cargoItem:${scope.cargoItemId}`
  if (scope.kind === 'leg') return `leg:${scope.legId}`
  return 'entityId' in scope && scope.entityId
    ? `${scope.kind}:${encodeURIComponent(scope.entityId)}`
    : scope.kind
}

describe('scope keys of the logistics cases', () => {
  it('equal the keys the logistics-specific function produced, for every scope of every case', () => {
    const cases = loadCaseCatalog(join(materialsDirectory, 'cases'))
    expect(cases.size).toBe(8)
    let compared = 0
    for (const { order } of cases.values()) {
      const facts = factsOf(order, { materialsDirectory })
      const scopes = [
        facts.root.scope,
        ...Object.values(facts.collections).flatMap((members) =>
          members.map((member) => member.scope),
        ),
      ]
      for (const scope of scopes) {
        expect(scopeKey(scope)).toBe(formerScopeKey(scope))
        compared += 1
      }
    }
    expect(compared).toBeGreaterThan(8)
  })
})
