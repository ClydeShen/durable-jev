import { fileURLToPath } from 'node:url'
import { businessCaseSchema } from '@durable-jev/contracts'
import { describe, expect, it } from 'vitest'
import { CaseStore } from '../adapters/case-store.js'
import { agentSummary } from './agent-summary.js'
import { loadRulePack } from './rule-pack.js'

const materials = fileURLToPath(
  new URL('../../../../domains/logistics/materials/', import.meta.url),
)
const pack = loadRulePack(materials, new Set(['R29']), {
  rootScope: 'order',
  classification: { scope: 'cargoItem', dimension: 'commodityGroups' },
})

describe('agentSummary', () => {
  it('reports the domain, the rule pack and the evaluation kinds the agent uses', () => {
    const store = CaseStore.open(':memory:', businessCaseSchema.parse)
    const summary = agentSummary('order-coordination', pack, store, {
      id: 'logistics',
      version: '1.2.3',
    })
    store.db.close()
    expect(summary.domain).toEqual({ id: 'logistics', version: '1.2.3' })
    expect(summary.rulePacks).toEqual([
      { policyVersion: 'policy-v1', ruleSetVersion: pack.ruleSet.ruleSetVersion },
    ])
    expect(summary.rulePackVersion).toBe(`policy-v1/${pack.ruleSet.ruleSetVersion}`)
    expect(summary.evaluationKinds).toEqual(['expression', 'humanGate', 'combinator'])
  })

  it('lists no kinds for an agent that owns no rules', () => {
    const store = CaseStore.open(':memory:', businessCaseSchema.parse)
    const summary = agentSummary('nobody' as never, pack, store, { id: 'logistics', version: '1' })
    store.db.close()
    expect(summary.evaluationKinds).toEqual([])
    expect(summary.rulesByKind).toEqual({})
  })
})
