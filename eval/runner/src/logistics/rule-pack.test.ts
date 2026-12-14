import { agentSummary, loadRulePack } from '@durable-jev/agent-core'
import { CaseStore } from '@durable-jev/agent-core/adapters'
import { businessCaseSchema } from '@durable-jev/contracts'
import { describe, expect, it } from 'vitest'
import { domain, loadLogisticsRulePack, materials } from './domain.js'

describe('logistics rule pack', () => {
  it('loads the policy-v1 materials without validation issues', () => {
    const pack = loadLogisticsRulePack(materials)
    expect(pack.policyVersion).toBe('policy-v1')
    expect(pack.ruleSet.rules.map((rule) => rule.ruleId)).toContain('R40')
  })

  it('finds the policy clause of every rule, with later amendments', () => {
    const pack = loadLogisticsRulePack(materials)
    const missing = pack.ruleSet.rules.filter((rule) => !pack.clauses.has(rule.ruleId))
    expect(missing.map((rule) => rule.ruleId)).toEqual([])
    expect(pack.clauses.get('R01')).toEqual({
      section: 'Part A. Order and cargo basics',
      paragraphs: [
        'R01 Order complete. Applies to: the order. The order must name a customer and a delivery window and must have at least one cargo item and at least one leg.',
      ],
    })
    expect(pack.clauses.get('R40')?.paragraphs.at(-1)).toBe(
      'Schedule G. Destination import requirements: R40 is extended: release also requires R41.',
    )
  })

  it('keeps the policy text in its sections, as written', () => {
    const { policy } = loadLogisticsRulePack(materials)
    expect(policy.title).toBe('Shipment Release Policy')
    expect(policy.preamble[0]).toMatch(/^\| Document No\. \|/)
    expect(policy.sections.map((section) => section.heading).slice(0, 5)).toEqual([
      '1. Purpose',
      '2. Scope',
      '3. Definitions and conventions',
      '4. Roles and responsibilities',
      'Part A. Order and cargo basics',
    ])
    expect(policy.sections.find((section) => section.heading.startsWith('G.NZ'))?.level).toBe(3)
    expect(policy.sections.at(-1)?.heading).toBe('Revision history')
  })

  it('refuses to start when R29 is not registered as a code evaluator', () => {
    expect(() => loadRulePack(materials, new Set(), { rootScope: 'order' })).toThrow(
      expect.objectContaining({ name: 'RulePackError' }),
    )
  })

  it('summarizes order-coordination evaluation kinds and rule pack version', () => {
    const pack = loadLogisticsRulePack(materials)
    const store = CaseStore.open(':memory:', businessCaseSchema.parse)
    const summary = agentSummary('order-coordination', pack, store, {
      id: domain.id,
      version: domain.version,
    })
    store.db.close()
    expect(summary.domain).toEqual({ id: 'logistics', version: domain.version })
    expect(summary.rulePacks).toEqual([
      { policyVersion: 'policy-v1', ruleSetVersion: pack.ruleSet.ruleSetVersion },
    ])
    expect(summary.rulePackVersion).toBe(`policy-v1/${pack.ruleSet.ruleSetVersion}`)
    expect(summary.evaluationKinds).toEqual(['expression', 'humanGate', 'combinator'])
  })

  it('lists no kinds for an agent that owns no logistics rules', () => {
    const pack = loadLogisticsRulePack(materials)
    const store = CaseStore.open(':memory:', businessCaseSchema.parse)
    const summary = agentSummary('nobody' as never, pack, store, {
      id: domain.id,
      version: '1',
    })
    store.db.close()
    expect(summary.evaluationKinds).toEqual([])
    expect(summary.rulesByKind).toEqual({})
  })
})
