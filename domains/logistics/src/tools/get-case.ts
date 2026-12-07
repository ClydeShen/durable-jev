import { defineTool, type ToolCallContext } from '@durable-jev/domain-contract'
import { z } from 'zod'
import type { Order } from '../order.js'
import { referenceOf } from '../reference-data.js'

export const getCase = defineTool({
  id: 'get-case',
  description:
    'Reads the order under investigation: the incident, legs with carrier names, cargo needs, delivery window and quote. Use it first. It changes nothing and takes no arguments.',
  mode: 'read',
  input: z.strictObject({}),
  output: z.object({
    incident: z.looseObject({}),
    legs: z.array(z.looseObject({ legId: z.string(), carrierId: z.string() })),
    cargo: z.array(z.looseObject({ description: z.string() })),
    deliveryWindow: z.looseObject({}),
    quote: z.looseObject({}),
  }),
  examples: [{}],
  activity: 'The helper reads the order',
  create:
    ({ materialsDirectory }) =>
    (_input, call: ToolCallContext<Order>) => {
      const reference = referenceOf(materialsDirectory)
      const order = call.case
      return {
        incident: call.investigation.incident as Record<string, unknown>,
        legs: order.legs.map((leg) => ({
          ...leg,
          carrierName: reference.carriers.get(leg.carrierId)?.name,
        })),
        cargo: order.cargoItems.map((item) => ({
          description: item.description,
          declaredCategories: item.declaredCategories,
          temperatureRange: item.temperatureRange,
          controlledClass: item.controlledClass,
          weightGrams: item.weightGrams,
        })),
        deliveryWindow: order.deliveryWindow,
        quote: order.quote,
      }
    },
})
