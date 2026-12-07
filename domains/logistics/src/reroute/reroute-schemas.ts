import { z } from 'zod'

export const rerouteIncidentSchema = z.object({
  type: z.literal('carrierCancelled'),
  legId: z.string().min(1),
})

export const rerouteProposalSchema = z.object({
  offerId: z.string().min(1).meta({ description: 'Id of a capacity offer that passed check-plan' }),
})
