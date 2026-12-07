import {
  type InvestigationDefinition,
  investigationResultToolId,
} from '@durable-jev/domain-contract'
import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import {
  investigationToolBlock,
  parseInvestigationResult,
  renderActivity,
  resultActivity,
  resultToolContract,
} from './investigation-result.js'

const definition = {
  id: 'review',
  proposal: z.object({ amountCents: z.number().int() }),
  activity: { propose: 'Proposes {amountCents} cents', escalate: 'Hands over' },
  tools: ['b-tool'],
} as unknown as InvestigationDefinition

const tool = (id: string) =>
  ({
    id,
    description: `${id} description long enough`,
    input: z.object({ n: z.number() }),
  }) as never

describe('the core result tool', () => {
  it('accepts a proposal that matches the declared schema', () => {
    expect(
      parseInvestigationResult(definition, {
        decision: 'propose',
        proposal: { amountCents: 5 },
        rationale: 'cheapest',
      }),
    ).toEqual({ decision: 'propose', proposal: { amountCents: 5 }, rationale: 'cheapest' })
  })

  it.each([
    { decision: 'propose', rationale: 'no proposal' },
    { decision: 'propose', proposal: { amountCents: 'five' }, rationale: 'bad type' },
    { decision: 'escalate' },
    { decision: 'approve', rationale: 'unknown decision' },
  ])('refuses %j', (args) => {
    expect(() => parseInvestigationResult(definition, args)).toThrow()
  })

  it('sends the model a flat object schema with the proposal schema inside', () => {
    const contract = resultToolContract(definition)
    expect(contract.name).toBe(investigationResultToolId)
    expect(contract.inputSchema).toMatchObject({
      type: 'object',
      required: ['decision', 'rationale'],
      properties: {
        proposal: { type: 'object', properties: { amountCents: { type: 'integer' } } },
      },
    })
  })

  it('lists the offered tools and the result tool in name order, ignoring tools not offered', () => {
    const block = investigationToolBlock(definition, [
      tool('z-tool'),
      tool('b-tool'),
      tool('a-tool'),
    ])
    expect(block.map((entry) => entry.name)).toEqual(['b-tool', investigationResultToolId])
  })

  it('renders the activity sentence from the call', () => {
    expect(resultActivity(definition, { decision: 'propose', proposal: { amountCents: 7 } })).toBe(
      'Proposes 7 cents',
    )
    expect(resultActivity(definition, { decision: 'escalate' })).toBe('Hands over')
    expect(renderActivity('Reads {limit} notes', {})).toBe('Reads  notes')
  })
})
