import type { Shipment } from '@durable-jev/contracts'
import { defineTool, type ToolCallContext } from '@durable-jev/domain-contract'
import { z } from 'zod'
import { referenceOf } from '../reroute/offer-check.js'

const offerSchema = z.looseObject({
  offerId: z.string(),
  carrierId: z.string(),
  vehicleId: z.string(),
  priceCents: z.number(),
})

export const searchCapacityOffers = defineTool({
  id: 'search-capacity-offers',
  description:
    'Lists spare capacity offers on the same origin and destination as a leg, cheapest first, with carrier qualifications and vehicle capabilities. Use it once for the incident leg; it does not check the rules, check-plan does.',
  mode: 'read',
  input: z.strictObject({
    legId: z.string().min(1).meta({ description: 'Id of the incident leg, such as LEG-1' }),
  }),
  output: z.union([z.array(offerSchema), z.object({ error: z.string() })]),
  examples: [{ legId: 'LEG-1' }],
  activity: 'The helper searches spare capacity for {legId}',
  create:
    ({ materialsDirectory }) =>
    (input, call: ToolCallContext<Shipment>) => {
      const reference = referenceOf(materialsDirectory)
      const leg = call.case.legs.find((candidate) => candidate.legId === input.legId)
      if (!leg) return { error: `no leg ${input.legId}` }
      return [...reference.capacityOffers.values()]
        .filter(
          (offer) =>
            offer.origin === leg.origin &&
            offer.destination === leg.destination &&
            offer.carrierId !== leg.carrierId,
        )
        .sort((left, right) => left.priceCents - right.priceCents)
        .map((offer) => ({
          ...offer,
          carrier: reference.carriers.get(offer.carrierId),
          vehicle: reference.vehicles.get(offer.vehicleId),
        }))
    },
})
