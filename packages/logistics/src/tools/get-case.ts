import type { Shipment } from '@durable-jev/contracts'
import { defineTool, type ToolCallContext } from '@durable-jev/domain-contract'
import { z } from 'zod'
import { referenceOf } from '../reroute/offer-check.js'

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
    (_input, call: ToolCallContext<Shipment>) => {
      const reference = referenceOf(materialsDirectory)
      const shipment = call.case
      return {
        incident: call.investigation.incident as Record<string, unknown>,
        legs: shipment.legs.map((leg) => ({
          ...leg,
          carrierName: reference.carriers.get(leg.carrierId)?.name,
        })),
        cargo: shipment.cargoItems.map((item) => ({
          description: item.description,
          declaredCategories: item.declaredCategories,
          temperatureRange: item.temperatureRange,
          controlledClass: item.controlledClass,
          weightGrams: item.weightGrams,
        })),
        deliveryWindow: shipment.deliveryWindow,
        quote: shipment.quote,
      }
    },
})
