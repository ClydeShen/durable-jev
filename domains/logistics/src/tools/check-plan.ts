import { defineTool, type ToolCallContext } from '@durable-jev/domain-contract'
import { z } from 'zod'
import type { Order } from '../order.js'
import { checkOffer } from '../reroute/offer-check.js'
import { planPasses } from '../reroute/reroute-plan.js'
import { ruleStatusSchema } from '../vocabulary.js'

export const checkPlan = defineTool({
  id: 'check-plan',
  description:
    'Pre-checks one offer as the replacement for the incident leg against the rule engine, as a trial that changes nothing. Only an offer whose checks all pass may be proposed. Call it for candidates cheapest first.',
  mode: 'read',
  input: z.strictObject({
    offerId: z.string().min(1).meta({ description: 'Id of an offer from search-capacity-offers' }),
  }),
  output: z.union([
    z.object({
      offerId: z.string(),
      passes: z.boolean(),
      checks: z.array(
        z.object({
          ruleId: z.string(),
          title: z.string(),
          scope: z.string(),
          status: ruleStatusSchema,
        }),
      ),
    }),
    z.object({ error: z.string() }),
  ]),
  examples: [{ offerId: 'OFF-HARBOUR-0600' }],
  activity:
    'The helper pre-checks offer {offerId} against the rules (a trial run; the order does not change)',
  create:
    ({ materialsDirectory }) =>
    async (input, call: ToolCallContext<Order>) => {
      const { offer, checks } = await checkOffer(call, input.offerId, materialsDirectory)
      if (!offer) return { error: `no offer ${input.offerId}` }
      return { offerId: offer.offerId, passes: planPasses(checks), checks }
    },
})
