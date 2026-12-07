import { describe, expect, expectTypeOf, it } from 'vitest'
import { z } from 'zod'
import type { SqlDatabase } from './define-evaluator.js'
import {
  type DraftToolContext,
  defineTool,
  inputSchemaOf,
  type ReadOnlySqlDatabase,
  type ReadToolContext,
  type ReadToolDefinition,
} from './define-tool.js'
import { toolContracts } from './index.js'
import minimal from './test-fixtures/minimal/src/index.js'

describe('toolContracts', () => {
  it('gives a model the name, description and input schema, ordered by id', () => {
    const contracts = toolContracts([...minimal.tools].reverse())
    expect(contracts.map((contract) => contract.name)).toEqual([
      'draft-claim-note',
      'read-claim-notes',
    ])
    expect(contracts[1]).toEqual({
      name: 'read-claim-notes',
      description: minimal.tools[0]?.description,
      inputSchema: {
        type: 'object',
        properties: {
          limit: {
            type: 'integer',
            minimum: 1,
            maximum: 20,
            description: 'How many of the newest notes',
          },
        },
        required: ['limit'],
      },
    })
    expect(Object.keys(contracts[1] ?? {}).sort()).toEqual(['description', 'inputSchema', 'name'])
  })

  it('rejects an input schema whose root is not an object', () => {
    const tool = { id: 'bad-tool', input: z.string() }
    expect(() => inputSchemaOf(tool)).toThrow('tool bad-tool must be an object schema')
  })
})

describe('tool modes are enforced by types', () => {
  it('gives a read tool no durable port and a database that cannot write', () => {
    expectTypeOf<ReadToolContext>().not.toHaveProperty('durable')
    expectTypeOf<ReadToolContext['db']>().toEqualTypeOf<ReadOnlySqlDatabase>()
    expectTypeOf<ReadOnlySqlDatabase>().not.toHaveProperty('exec')
    expectTypeOf<ReturnType<ReadOnlySqlDatabase['prepare']>>().not.toHaveProperty('run')
    expectTypeOf<ReadToolDefinition['create']>().parameter(0).toEqualTypeOf<ReadToolContext>()
  })

  it('gives a draft tool the durable port and the full database', () => {
    expectTypeOf<DraftToolContext>().toHaveProperty('durable')
    expectTypeOf<DraftToolContext['db']>().toEqualTypeOf<SqlDatabase>()
  })

  it('infers the input and output types of a tool from its schemas', () => {
    const tool = defineTool({
      id: 'echo-value',
      description: 'Echoes a value back; used only to check type inference',
      mode: 'read',
      input: z.object({ value: z.string() }),
      output: z.object({ echoed: z.string() }),
      examples: [{ value: 'a' }],
      activity: 'Echoes {value}',
      create: () => (input) => ({ echoed: input.value }),
    })
    expectTypeOf(tool.examples[0]).toEqualTypeOf<{ value: string }>()
  })
})
