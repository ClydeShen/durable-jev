import type { Shipment } from '@durable-jev/contracts'
import type { ToolDefinition } from '@durable-jev/domain-contract'
import { checkPlan } from './tools/check-plan.js'
import { getCase } from './tools/get-case.js'
import { readCaseEvidence } from './tools/read-case-evidence.js'
import { searchCapacityOffers } from './tools/search-capacity-offers.js'
import { submitEvidenceDraft } from './tools/submit-evidence-draft.js'

/** Every tool of the logistics domain, in the order the domain declares them. */
export const logisticsTools: ToolDefinition<Shipment>[] = [
  getCase,
  searchCapacityOffers,
  checkPlan,
  readCaseEvidence,
  submitEvidenceDraft,
]
