import { businessCaseSchema } from '@durable-jev/contracts'
import type { RuleDefinition } from '@durable-jev/rule-engine'
import { describe, expect, it } from 'vitest'
import { CaseStore } from '../adapters/case-store.js'
import { agentSummary } from './agent-summary.js'
import type { RulePack } from './rule-pack.js'

function rule(ruleId: string, overrides: Partial<RuleDefinition>): RuleDefinition {
  return {
    ruleId,
    version: '1',
    title: ruleId,
    owner: 'record-coordination',
    scope: 'record',
    dependsOn: [],
    evaluation: { kind: 'expression', ref: ruleId },
    unknownPolicy: 'block',
    inputPaths: [],
    parameters: [],
    invalidationTriggers: ['record'],
    ...overrides,
  }
}

const pack: RulePack = {
  policyVersion: 'policy-v1',
  ruleSet: {
    ruleSetVersion: 'r1',
    rootScope: 'record',
    lookupTable: [],
    rules: [
      rule('R03', {
        dependsOn: ['R01', 'R02'],
        evaluation: { kind: 'combinator', ref: 'R03' },
        combiner: {
          op: 'and',
          of: [
            { op: 'ref', ruleId: 'R01' },
            { op: 'ref', ruleId: 'R02' },
          ],
        },
      }),
      rule('R02', {
        dependsOn: ['R01'],
        evaluation: { kind: 'humanGate', ref: 'R02' },
        humanGate: {
          taskType: 'APPROVAL',
          steps: [{ requiredRole: 'reviewer' }],
          mode: 'sequential',
          distinctActors: true,
          evidenceRequirements: [],
          expiresAfterHours: 12,
        },
      }),
      rule('R01', {
        evaluation: { kind: 'expression', ref: 'R01' },
        expression: { passWhen: 'true' },
      }),
      rule('R04', {
        owner: 'other-agent',
        evaluation: { kind: 'expression', ref: 'R04' },
        expression: { passWhen: 'true' },
      }),
    ],
  },
  parameters: {},
  policy: { title: 'Synthetic Policy', preamble: [], sections: [] },
  clauses: new Map(),
}

describe('agentSummary', () => {
  it('reports the domain, the rule pack and the evaluation kinds the agent uses', () => {
    const store = CaseStore.open(':memory:', businessCaseSchema.parse)
    const summary = agentSummary('record-coordination', pack, store, {
      id: 'inspection',
      version: '1.2.3',
    })
    store.db.close()
    expect(summary.domain).toEqual({ id: 'inspection', version: '1.2.3' })
    expect(summary.rulePacks).toEqual([
      { policyVersion: 'policy-v1', ruleSetVersion: pack.ruleSet.ruleSetVersion },
    ])
    expect(summary.rulePackVersion).toBe(`policy-v1/${pack.ruleSet.ruleSetVersion}`)
    expect(summary.evaluationKinds).toEqual(['expression', 'humanGate', 'combinator'])
  })

  it('lists no kinds for an agent that owns no rules', () => {
    const store = CaseStore.open(':memory:', businessCaseSchema.parse)
    const summary = agentSummary('nobody' as never, pack, store, {
      id: 'inspection',
      version: '1',
    })
    store.db.close()
    expect(summary.evaluationKinds).toEqual([])
    expect(summary.rulesByKind).toEqual({})
  })
})
