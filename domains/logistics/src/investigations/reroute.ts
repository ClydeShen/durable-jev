import { defineInvestigation, investigationResultToolId } from '@durable-jev/domain-contract'
import type { Order } from '../order.js'
import { referenceOf } from '../reference-data.js'
import { checkOffer } from '../reroute/offer-check.js'
import { planPasses, reroutePatch } from '../reroute/reroute-plan.js'
import { rerouteIncidentSchema, rerouteProposalSchema } from '../reroute/reroute-schemas.js'
import { scriptedRerouter } from '../reroute/scripted-rerouter.js'

const instructions = [
  'You are the investigator of the transport planning agent in a logistics company.',
  'A leg of an order lost its carrier. Find a replacement from the spare capacity offers.',
  'Read the case, list the offers for the incident leg, and pre-check candidates with check-plan.',
  'Only propose an offer whose checks all pass; prefer the cheapest such offer.',
  'If no offer passes, escalate to the planner. Explain your choice in the rationale,',
  'written for the planner in plain English,',
  'naming the rules each rejected offer failed.',
  `Call ${investigationResultToolId} exactly once, then give a one-sentence summary.`,
  'You cannot approve, apply or dispatch anything; a human planner decides on your proposal.',
].join('\n')

export const reroute = defineInvestigation({
  id: 'reroute',
  owner: 'transport-planning',
  description: 'Finds replacement transport capacity when a leg loses its carrier',
  instructions,
  task: 'Investigate the incident and submit a reroute proposal or an escalation.',
  tools: ['get-case', 'search-capacity-offers', 'check-plan'],
  incident: rerouteIncidentSchema,
  proposal: rerouteProposalSchema,
  activity: {
    propose: 'The helper submits its finding: reroute to {offerId}',
    escalate: 'The helper submits its finding: no offer passes, handed to a person',
  },
  deciderRole: 'transportPlanner',
  accepts: async (proposal, call: Parameters<typeof checkOffer>[0], { materialsDirectory }) => {
    const { offer, checks } = await checkOffer(call, proposal.offerId, materialsDirectory)
    if (!offer || !planPasses(checks)) {
      return { ok: false, reason: 'only an offer whose checks all pass can be proposed' }
    }
    return {
      ok: true,
      details: {
        legId: rerouteIncidentSchema.parse(call.investigation.incident).legId,
        carrierId: offer.carrierId,
        vehicleId: offer.vehicleId,
        plannedDeparture: offer.plannedDeparture,
        plannedArrival: offer.plannedArrival,
        extraCostCents: Math.max(0, offer.priceCents - call.case.quote.amountCents),
        checks,
      },
    }
  },
  revisionOf: (order: Order, proposal, { incident, materialsDirectory }) => {
    const offer = referenceOf(materialsDirectory).capacityOffers.get(proposal.offerId)
    if (!offer) throw new Error(`offer ${proposal.offerId} is no longer listed`)
    return reroutePatch(order, rerouteIncidentSchema.parse(incident).legId, offer)
  },
  scripted: scriptedRerouter,
})
