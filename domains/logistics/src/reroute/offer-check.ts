import type { ToolCallContext } from '@durable-jev/domain-contract'
import type { Order } from '../order.js'
import { type CapacityOffer, referenceOf } from '../reference-data.js'
import { type PlanCheck, planChecks, reroutePatch } from './reroute-plan.js'
import { rerouteIncidentSchema } from './reroute-schemas.js'
import { ruleTitlesOf } from './rule-titles.js'

/** Pre-checks an offer as the replacement for the incident leg with a what-if rule evaluation. */
export async function checkOffer(
  call: ToolCallContext<Order>,
  offerId: string,
  materialsDirectory: string,
): Promise<{ offer?: CapacityOffer; checks: PlanCheck[] }> {
  const offer = referenceOf(materialsDirectory).capacityOffers.get(offerId)
  if (!offer) return { checks: [] }
  const { legId } = rerouteIncidentSchema.parse(call.investigation.incident)
  const outcomes = await call.trial(reroutePatch(call.case, legId, offer))
  return { offer, checks: planChecks(outcomes, legId, ruleTitlesOf(materialsDirectory)) }
}
