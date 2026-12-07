import { businessCaseSchema } from '@durable-jev/contracts'
import { ScriptedJudge } from '@durable-jev/model-providers'
import type { CaseFacts, RuleDefinition, RuleSet } from '@durable-jev/rule-engine'
import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { CaseStore } from '../adapters/case-store.js'
import { CaseRuntime } from './case-runtime.js'
import { completeCase } from './complete-case.js'
import { LocalAgentClient } from './local-agent-client.js'
import { CaseOrchestrator } from './orchestration.js'

const testCaseSchema = businessCaseSchema.extend({
  cargoItems: z.array(z.object({ cargoItemId: z.string().min(1) })),
})
type TestCase = z.infer<typeof testCaseSchema>

const rule = (ruleId: string, overrides: Partial<RuleDefinition>): RuleDefinition => ({
  ruleId,
  version: '1',
  title: ruleId,
  owner: 'order-coordination',
  scope: 'order',
  dependsOn: [],
  evaluation: { kind: 'expression', ref: ruleId },
  unknownPolicy: 'block',
  inputPaths: [],
  parameters: [],
  invalidationTriggers: ['cargo'],
  ...overrides,
})

const ruleSet: RuleSet = {
  ruleSetVersion: 'test',
  rootScope: 'order',
  mixingMatrix: [],
  rules: [
    rule('R05', { expression: { passWhen: 'count(cargoItems) <= 2' } }),
    rule('R40', {
      dependsOn: ['R05'],
      evaluation: { kind: 'combinator', ref: 'R40' },
      combiner: { op: 'ref', ruleId: 'R05' },
    }),
  ],
}

const completion = { gateRule: 'R40', role: 'approver' }
const roleLabels = { approver: 'Claims approver' }
const approver = { id: 'ann', role: 'approver' }
const now = () => '2026-11-01T09:00:00.000Z'

const caseOf = (caseRevision: number, items: number): TestCase => ({
  caseId: 'C-1',
  correlationId: 'corr-C-1',
  caseRevision,
  entityVersions: { cargo: caseRevision },
  cargoItems: Array.from({ length: items }, (_, index) => ({ cargoItemId: `ITEM-${index}` })),
})

const factsOf = (current: TestCase): CaseFacts => ({
  entityVersions: current.entityVersions,
  root: { scope: { kind: 'order' }, facts: {} },
  context: { cargoItems: current.cargoItems.map(() => ({})) },
  collections: {},
})

function setup() {
  const store = CaseStore.open(':memory:', testCaseSchema.parse)
  const runtime = new CaseRuntime({
    agentId: 'order-coordination',
    store,
    rulePack: {
      policyVersion: 'test',
      ruleSet,
      parameters: {},
      policy: { title: '', preamble: [], sections: [] },
      clauses: new Map(),
    },
    codeEvaluators: new Map(),
    judgeFor: () => new ScriptedJudge([]),
    factsOf,
    now,
  })
  const orchestrator = new CaseOrchestrator(
    [new LocalAgentClient('order-coordination', runtime, store)],
    ruleSet,
    (caseId) => store.caseRecord(caseId)?.data,
  )
  const completedEvents = () =>
    store.db
      .prepare("SELECT payload_json FROM outbox WHERE event_name = 'case.completed'")
      .all() as { payload_json: string }[]
  return { store, orchestrator, completedEvents }
}

describe('completeCase', () => {
  it('marks the case completed and records one event when the gate rule passes', async () => {
    const { store, orchestrator, completedEvents } = setup()
    await orchestrator.submit(caseOf(1, 2))
    expect(
      await completeCase(orchestrator, store, completion, roleLabels, 'C-1', approver, now),
    ).toEqual({
      ok: true,
    })
    expect(store.caseRecord('C-1')?.completedAt).toBe(now())
    expect(completedEvents().map((row) => JSON.parse(row.payload_json))).toEqual([
      { caseRevision: 1, confirmedBy: 'ann' },
    ])
  })

  it('refuses a role other than the completion role and changes nothing', async () => {
    const { store, orchestrator, completedEvents } = setup()
    await orchestrator.submit(caseOf(1, 2))
    const result = await completeCase(
      orchestrator,
      store,
      completion,
      roleLabels,
      'C-1',
      { id: 'bob', role: 'clerk' },
      now,
    )
    expect(result).toEqual({
      ok: false,
      reason: 'ROLE_NOT_ALLOWED',
      message: 'only the Claims approver completes a case',
    })
    expect(
      await completeCase(
        orchestrator,
        store,
        completion,
        {},
        'C-1',
        { id: 'bob', role: 'clerk' },
        now,
      ),
    ).toMatchObject({ message: `only the ${completion.role} completes a case` })
    expect(store.caseRecord('C-1')?.completedAt).toBeUndefined()
    expect(completedEvents()).toHaveLength(0)
  })

  it('refuses a second completion and records the event once', async () => {
    const { store, orchestrator, completedEvents } = setup()
    await orchestrator.submit(caseOf(1, 2))
    await completeCase(orchestrator, store, completion, roleLabels, 'C-1', approver, now)
    const again = await completeCase(
      orchestrator,
      store,
      completion,
      roleLabels,
      'C-1',
      approver,
      now,
    )
    expect(again).toMatchObject({ ok: false, reason: 'ALREADY_COMPLETED' })
    expect(completedEvents()).toHaveLength(1)
  })

  it('refuses when the case changed after the review', async () => {
    const { store, orchestrator, completedEvents } = setup()
    await orchestrator.submit(caseOf(1, 2))
    const revising = {
      propagate: async (caseId: string) => {
        await orchestrator.submit(caseOf(2, 2))
        await orchestrator.propagate(caseId)
      },
    } as unknown as CaseOrchestrator
    const result = await completeCase(revising, store, completion, roleLabels, 'C-1', approver, now)
    expect(result).toMatchObject({ ok: false, reason: 'CHANGED' })
    expect(store.caseRecord('C-1')?.completedAt).toBeUndefined()
    expect(completedEvents()).toHaveLength(0)
  })

  it('refuses when the gate rule does not pass and names what blocks it', async () => {
    const { store, orchestrator, completedEvents } = setup()
    await orchestrator.submit(caseOf(1, 3))
    const result = await completeCase(
      orchestrator,
      store,
      completion,
      roleLabels,
      'C-1',
      approver,
      now,
    )
    expect(result).toMatchObject({ ok: false, reason: 'NOT_READY' })
    expect(result.ok ? '' : result.message).toMatch(/^R40 is FAIL/)
    expect(completedEvents()).toHaveLength(0)
  })

  it('refuses when the gate rule was never evaluated', async () => {
    const { store, completedEvents } = setup()
    store.putCase(caseOf(1, 2), now())
    const idle = { propagate: async () => undefined } as unknown as CaseOrchestrator
    const result = await completeCase(idle, store, completion, roleLabels, 'C-1', approver, now)
    expect(result).toMatchObject({
      ok: false,
      reason: 'NOT_READY',
      message: 'R40 is not evaluated; blocked by nothing',
    })
    expect(completedEvents()).toHaveLength(0)
  })
})
