import { investigationToolBlock } from '@durable-jev/agent-core'
import { investigationResultToolId } from '@durable-jev/domain-contract'
import { expect, it } from 'vitest'
import { logisticsTools } from '../logistics-tools.js'
import { reroute } from './reroute.js'

const tokensOf = (block: unknown) => Math.ceil(JSON.stringify(block).length / 4)

it('sends the reroute investigation its three read tools and the result tool in name order', () => {
  const block = investigationToolBlock(reroute, logisticsTools)
  expect(block.map((tool) => tool.name)).toEqual([
    'check-plan',
    'get-case',
    'search-capacity-offers',
    investigationResultToolId,
  ])
  expect(investigationToolBlock(reroute, [...logisticsTools].reverse())).toEqual(block)
})

it('keeps the reroute tool block within its token budget', () => {
  const budget = 550
  const size = tokensOf(investigationToolBlock(reroute, logisticsTools))
  expect(size).toBeLessThanOrEqual(budget)
})
