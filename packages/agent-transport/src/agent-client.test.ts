import { mkdtempSync, rmSync } from 'node:fs'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { agentSummary, CaseRuntime, LocalAgentClient, type RulePack } from '@durable-jev/agent-core'
import { CaseStore } from '@durable-jev/agent-core/adapters'
import { businessCaseSchema, declaredJudges } from '@durable-jev/contracts'
import type { HumanAction } from '@durable-jev/human-tasks'
import {
  type RuleDefinition,
  type RuleOutcome,
  type RuleSet,
  validateRuleSet,
} from '@durable-jev/rule-engine'
import express, { type ErrorRequestHandler } from 'express'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { A2aAgentClient } from './a2a/a2a-agent-client.js'
import { a2aRoutes, agentCard } from './a2a/a2a-server.js'
import { agentRouter } from './native/agent-router.js'
import { HttpAgentClient } from './native/http-agent-client.js'

const cardFacts = {
  domain: { id: 'logistics', version: '0.0.0' },
  rulePacks: [],
  evaluationKinds: [],
}
const recordSchema = businessCaseSchema
  .extend({ amountCents: z.number().int().nonnegative() })
  .strict()
const base: Pick<
  RuleDefinition,
  | 'owner'
  | 'scope'
  | 'version'
  | 'unknownPolicy'
  | 'parameters'
  | 'inputPaths'
  | 'invalidationTriggers'
> = {
  owner: 'record-review',
  scope: 'record',
  version: '1',
  unknownPolicy: 'block',
  parameters: [],
  inputPaths: [],
  invalidationTriggers: ['amount'],
}
const ruleSet: RuleSet = {
  rootScope: 'record',
  ruleSetVersion: 'contract',
  mixingMatrix: [],
  rules: [
    {
      ...base,
      ruleId: 'CHECK-01',
      title: 'Amount limit',
      dependsOn: [],
      evaluation: { kind: 'expression', ref: 'CHECK-01' },
      expression: { passWhen: 'record.amountCents <= params.limit' },
      parameters: ['limit'],
    },
    {
      ...base,
      ruleId: 'CHECK-02',
      title: 'Review',
      dependsOn: ['CHECK-01'],
      inputPaths: ['record.amountCents'],
      evaluation: { kind: 'humanGate', ref: 'CHECK-02' },
      humanGate: {
        taskType: 'APPROVAL',
        steps: [{ requiredRole: 'recordReviewer' }],
        mode: 'sequential',
        distinctActors: true,
        evidenceRequirements: [],
        expiresAfterHours: 12,
      },
    },
    {
      ...base,
      ruleId: 'CHECK-03',
      title: 'Ready',
      dependsOn: ['CHECK-02'],
      evaluation: { kind: 'combinator', ref: 'CHECK-03' },
      combiner: { op: 'ref', ruleId: 'CHECK-02' },
    },
  ],
}
const pack: RulePack = {
  policyVersion: 'fixture',
  ruleSet,
  parameters: { limit: 1000 },
  policy: { title: 'Contract fixture', preamble: [], sections: [] },
  clauses: new Map(),
}
const data = {
  caseId: 'REC-1',
  correlationId: 'corr-1',
  caseRevision: 1,
  entityVersions: { amount: 1 },
  amountCents: 100,
}
const stores = new Set<CaseStore<z.infer<typeof recordSchema>>>()
const directories: string[] = []

function open(path = ':memory:') {
  const store = CaseStore.open(path, recordSchema.parse)
  stores.add(store)
  const runtime = new CaseRuntime({
    store,
    rulePack: pack,
    agentId: 'record-review',
    codeEvaluators: new Map(),
    judgeFor: () => ({
      provider: 'scripted',
      capabilities: declaredJudges.scripted,
      ask: async () => {
        throw new Error('unexpected semantic question')
      },
    }),
    factsOf: (record) => ({
      entityVersions: record.entityVersions,
      root: { scope: { kind: 'record' }, facts: record },
      context: { record },
      collections: {},
    }),
    now: () => '2026-10-24T08:00:00Z',
  })
  return { store, runtime, client: new LocalAgentClient('record-review', runtime, store) }
}

afterEach(() => {
  for (const store of stores) store.db.close()
  stores.clear()
  for (const directory of directories.splice(0)) rmSync(directory, { recursive: true })
})

describe('agent contract (synthetic record fixture, not an insurance experiment)', () => {
  it('does not let a concurrent rejection overwrite an accepted approval', async () => {
    const agent = open()
    const [task] = (await agent.runtime.submit(data)).tasks
    const decisions = await Promise.all(
      (['approve', 'reject'] as const).map((type) =>
        agent.runtime.decide(task?.humanTaskId ?? '', {
          type,
          actor: { id: 'reviewer', role: 'recordReviewer' },
        }),
      ),
    )
    expect(decisions[0]).toMatchObject({ ok: true })
    expect(decisions[1]).toMatchObject({ ok: false, reason: 'NOT_OPEN' })
    expect(agent.store.task(task?.humanTaskId ?? '')?.status).toBe('APPROVED')
  })

  it('validates new identities, roles and scopes without logistics vocabulary', () => {
    expect(
      validateRuleSet(ruleSet, {
        policyParameters: new Set(['limit']),
        constraints: {
          rootScope: 'record',
          scopes: ['record'],
          agents: ['record-review'],
          roles: ['recordReviewer'],
          invalidationTriggers: ['amount'],
        },
      }).valid,
    ).toBe(true)
  })

  it('restores waiting work from SQLite and reissues approval on changed facts', async () => {
    const directory = mkdtempSync(join(tmpdir(), 'durable-jev-agent-client-'))
    directories.push(directory)
    const path = join(directory, 'record.sqlite')
    const first = open(path)
    const pending = await first.runtime.submit(data)
    const task = pending.tasks[0]
    if (!task) throw new Error('missing human task')
    first.store.db.close()
    stores.delete(first.store)
    const restored = open(path)
    expect(restored.runtime.view(data.caseId).tasks[0]).toEqual(task)
    expect(
      await restored.runtime.decide(task.humanTaskId, {
        type: 'approve',
        actor: { id: 'other', role: 'wrongRole' },
      }),
    ).toMatchObject({ ok: false, reason: 'UNAUTHORIZED' })
    expect(
      await restored.runtime.decide(task.humanTaskId, {
        type: 'approve',
        actor: { id: 'reviewer', role: 'recordReviewer' },
      }),
    ).toMatchObject({ ok: true })
    expect(
      restored.runtime.view(data.caseId).outcomes.find((outcome) => outcome.ruleId === 'CHECK-03')
        ?.status,
    ).toBe('PASS')
    const revised = await restored.runtime.submit({
      ...data,
      caseRevision: 2,
      amountCents: 200,
      entityVersions: { amount: 2 },
    })
    expect(revised.tasks.find((item) => item.humanTaskId === task.humanTaskId)?.status).toBe(
      'SUPERSEDED',
    )
    expect(revised.tasks.filter((item) => item.status === 'OPEN')).toHaveLength(1)
  })

  it.each(['native', 'a2a'] as const)(
    'gives the same case the same state over %s as in process',
    async (mode) => {
      const local = open()
      const agent = open()
      const app = express()
      app.use(express.json())
      const server = app.listen(0)
      await new Promise<void>((resolve) => server.once('listening', resolve))
      const url = `http://localhost:${(server.address() as AddressInfo).port}`
      app.use(
        '/agent',
        agentRouter(agent.client, () =>
          agentSummary('record-review', pack, agent.store, { id: 'test', version: '1' }),
        ),
      )
      app.use(
        a2aRoutes(
          agent.client,
          agentCard(
            { name: 'Record review', description: 'Contract fixture' },
            url,
            '1',
            cardFacts,
          ),
        ),
      )
      const native = new HttpAgentClient('record-review', url)
      const client = mode === 'native' ? native : new A2aAgentClient('record-review', url, native)
      try {
        const expected = await local.client.submit(data)
        const actual = await client.submit(data)
        expect(actual).toEqual(expected)
        expect(await client.state(data.caseId)).toEqual(await local.client.state(data.caseId))
      } finally {
        server.closeAllConnections()
        await new Promise<void>((resolve, reject) =>
          server.close((error) => (error ? reject(error) : resolve())),
        )
      }
    },
  )

  it.each(['native', 'a2a'] as const)(
    'uses the same domain validation and flow over %s',
    async (mode) => {
      const agent = open()
      const app = express()
      app.use(express.json())
      const server = app.listen(0)
      await new Promise<void>((resolve) => server.once('listening', resolve))
      const url = `http://localhost:${(server.address() as AddressInfo).port}`
      app.use(
        '/agent',
        agentRouter(agent.client, () =>
          agentSummary('record-review', pack, agent.store, { id: 'test', version: '1' }),
        ),
      )
      app.use(
        a2aRoutes(
          agent.client,
          agentCard(
            { name: 'Record review', description: 'Contract fixture' },
            url,
            '1',
            cardFacts,
          ),
        ),
      )
      const errors: ErrorRequestHandler = (error, _request, response, _next) => {
        response.status(400).json({ error: String(error) })
      }
      app.use(errors)
      const native = new HttpAgentClient('record-review', url)
      const client = mode === 'native' ? native : new A2aAgentClient('record-review', url, native)
      try {
        const state = await client.submit(data)
        expect(state.tasks[0]?.requiredRole).toBe('recordReviewer')
        const task = state.tasks[0]
        if (!task) throw new Error('missing human task')
        const decide = vi.spyOn(agent.client, 'decide')
        const evaluate = vi.spyOn(agent.client, 'evaluate')
        const invalidActions = [
          { type: 'approve' },
          { type: 'approve', actor: { id: '', role: 'recordReviewer' } },
          { type: 'complete', actor: { id: 'reviewer', role: 'recordReviewer' } },
          {
            type: 'complete',
            actor: { id: 'reviewer', role: 'recordReviewer' },
            fields: {},
            evidenceRefs: 'invalid',
          },
          { type: 'supersede' },
          { type: 'unknown' },
          { type: 'carryForward', target: task.target },
        ]
        for (const action of invalidActions) {
          // Deliberately send invalid wire data through the typed client.
          await expect(client.decide(task.humanTaskId, action as HumanAction)).rejects.toThrow()
        }
        for (const foreign of [[null], [{ ...state.outcomes[0], status: 'INVALID' }]]) {
          await expect(client.evaluate(data.caseId, foreign as RuleOutcome[])).rejects.toThrow()
        }
        expect(decide).not.toHaveBeenCalled()
        expect(evaluate).not.toHaveBeenCalled()
        expect(agent.store.task(task.humanTaskId)?.status).toBe('OPEN')
        expect(
          await client.decide(task.humanTaskId, {
            type: 'approve',
            actor: { id: 'reviewer', role: 'recordReviewer' },
          }),
        ).toMatchObject({ ok: true })
        expect(
          (await client.state(data.caseId)).outcomes.find(
            (outcome) => outcome.ruleId === 'CHECK-03',
          )?.status,
        ).toBe('PASS')
        await expect(
          client.submit({ ...data, caseId: 'INVALID', amountCents: 'invalid' }),
        ).rejects.toThrow()
        expect(agent.store.caseRecord('INVALID')).toBeUndefined()
        await client.reset(data.caseId)
        expect(agent.store.caseRecord(data.caseId)).toBeUndefined()
        await client.submit(data)
        expect(agent.store.caseRecord(data.caseId)?.data.amountCents).toBe(100)
        expect(
          (await client.state(data.caseId)).tasks.filter((item) => item.status === 'OPEN'),
        ).toHaveLength(1)
      } finally {
        server.closeAllConnections()
        await new Promise<void>((resolve, reject) =>
          server.close((error) => (error ? reject(error) : resolve())),
        )
      }
    },
  )
})
