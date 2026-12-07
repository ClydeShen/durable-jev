import { DurableInvestigator, type ToolCallRecord } from '@durable-jev/agent-harness'
import { businessCaseSchema } from '@durable-jev/contracts'
import { defineTool } from '@durable-jev/domain-contract'
import { unpublishedEvents } from '@durable-jev/store'
import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { CaseStore } from '../adapters/case-store.js'
import { sqliteDurableExecution } from '../adapters/sqlite-durable-execution.js'
import { investigationTools, type ToolScope } from './tool-runtime.js'

const stored = { caseId: 'C-1', correlationId: 'corr-1', caseRevision: 3, entityVersions: {} }
const scope: ToolScope = {
  investigationId: 'C-1/INV-r3',
  caseId: 'C-1',
  caseRevision: 3,
  incident: { reason: 'test' },
}

const readWrites = defineTool({
  id: 'write-from-read',
  description: 'A read tool that tries to write; the core must refuse it.',
  mode: 'read',
  input: z.object({}),
  output: z.object({ ok: z.boolean() }),
  examples: [{}],
  activity: 'Tries to write',
  create:
    ({ db }) =>
    () => {
      db.prepare('DELETE FROM cases')
      return { ok: true }
    },
})

const badOutput = defineTool({
  id: 'bad-output',
  description: 'A tool whose result does not match its output schema.',
  mode: 'read',
  input: z.object({}),
  output: z.object({ count: z.number() }),
  examples: [{}],
  activity: 'Counts',
  create: () => () => ({ count: 'many' }) as never,
})

const readContext = defineTool({
  id: 'read-context',
  description: 'Returns what the core puts in the call context of a read tool.',
  mode: 'read',
  input: z.object({ echo: z.string() }),
  output: z.object({ revision: z.number(), investigation: z.string(), hasRecord: z.boolean() }),
  examples: [{ echo: 'x' }],
  activity: 'Reads {echo}',
  create: () => (_input, call) => ({
    revision: call.investigation.caseRevision,
    investigation: call.investigation.id,
    hasRecord: 'record' in call,
  }),
})

const draft = defineTool({
  id: 'draft-note',
  description: 'Records one draft note; repeating the same note stores one event.',
  mode: 'draft',
  input: z.object({ note: z.string() }),
  output: z.object({ status: z.string() }),
  examples: [{ note: 'n' }],
  activity: 'Drafts {note}',
  create:
    ({ durable }) =>
    (input, call) => ({
      status: durable.once(
        { operationId: `${call.investigation.id}/${input.note}`, kind: 'note', request: input },
        () => call.record('note.drafted', { note: input.note }),
      ).status,
    }),
})

function fixture() {
  const cases = CaseStore.open(':memory:', businessCaseSchema.parse)
  cases.putCase(stored, '2026-12-07T00:00:00Z')
  const tools = investigationTools({
    tools: [readWrites, badOutput, readContext, draft],
    db: cases.db,
    durable: sqliteDurableExecution(cases.db),
    cases,
    materialsDirectory: 'unused',
  })
  const named = (name: string) => {
    const found = tools.find((tool) => tool.name === name)
    if (!found) throw new Error(`no tool ${name}`)
    return found
  }
  return { cases, tools, named }
}

describe('investigationTools', () => {
  it('gives a read tool the investigation but no record capability', async () => {
    const { named } = fixture()
    await expect(named('read-context').execute({ echo: 'x' }, scope)).resolves.toEqual({
      revision: 3,
      investigation: 'C-1/INV-r3',
      hasRecord: false,
    })
  })

  it('refuses a read tool that tries to write', async () => {
    const { named, cases } = fixture()
    await expect(named('write-from-read').execute({}, scope)).rejects.toThrow(
      'a read tool may only read',
    )
    expect(cases.caseRecord('C-1')?.data).toEqual(stored)
  })

  it('refuses a result that does not match the output schema', async () => {
    const { named } = fixture()
    await expect(named('bad-output').execute({}, scope)).rejects.toThrow(
      'does not match its output schema',
    )
  })

  it('refuses an argument that does not match the input schema', async () => {
    const { named } = fixture()
    await expect(named('read-context').execute({ echo: 7 }, scope)).rejects.toThrow()
  })

  it('lets a draft tool record once per operation', async () => {
    const { named, cases } = fixture()
    const first = await named('draft-note').execute({ note: 'n' }, scope)
    const again = await named('draft-note').execute({ note: 'n' }, scope)
    expect([first, again]).toEqual([{ status: 'applied' }, { status: 'duplicate' }])
    expect(unpublishedEvents(cases.db).map((event) => event.eventName)).toEqual(['note.drafted'])
  })

  it('reports a trial without a runtime as a failed call', async () => {
    const { cases } = fixture()
    const [tool] = investigationTools({
      tools: [
        defineTool({
          id: 'try-patch',
          description: 'Evaluates a patch with trial; fails when no trial is available.',
          mode: 'read',
          input: z.object({}),
          output: z.object({ ok: z.boolean() }),
          examples: [{}],
          activity: 'Trials',
          create: () => async (_input, call) => {
            await call.trial({})
            return { ok: true }
          },
        }),
      ],
      db: cases.db,
      durable: sqliteDurableExecution(cases.db),
      cases,
      materialsDirectory: 'unused',
    })
    await expect(tool?.execute({}, scope)).rejects.toThrow('no trial evaluation')
  })

  it('records an invalid result as a refusal when the model calls the tool', async () => {
    const { tools } = fixture()
    const calls: ToolCallRecord<ToolScope>[] = []
    const opened = await DurableInvestigator.open<ToolScope>({
      storage: 'memory',
      instructions: 'Call the tool.',
      tools,
      scopeOf: () => scope,
      model: {
        kind: 'scripted',
        next: (results) =>
          results.length ? { answer: JSON.stringify(results) } : { call: 'bad-output', args: {} },
      },
      onToolCall: (record) => calls.push(record),
    })
    try {
      const outcome = await opened.run(await opened.begin(), 'r1', 'Go', {})
      expect(outcome.status).toBe('finished')
      expect(calls.map((call) => call.rejectionCode)).toEqual([undefined, 'tool_error'])
      expect(calls[1]?.blocked).toContain('does not match its output schema')
    } finally {
      await opened.close()
    }
  })
})
