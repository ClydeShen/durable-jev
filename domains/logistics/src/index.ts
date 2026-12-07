import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { defineDomain } from '@durable-jev/domain-contract'
import { agents } from './agents.js'
import { readCase } from './case-reading.js'
import { transportReservation } from './evaluators/transport-reservation.js'
import { factsOf } from './facts.js'
import { reroute } from './investigations/reroute.js'
import { cargoCategorySchema, orderSchema } from './order.js'
import { presentationOf } from './presentation.js'
import { referenceOf } from './reference-data.js'
import { checkPlan } from './tools/check-plan.js'
import { getCase } from './tools/get-case.js'
import { readCaseEvidence } from './tools/read-case-evidence.js'
import { searchCapacityOffers } from './tools/search-capacity-offers.js'
import { submitEvidenceDraft } from './tools/submit-evidence-draft.js'
import { completion, roles } from './vocabulary.js'

const materialsDirectory = fileURLToPath(new URL('../materials', import.meta.url))
const { version } = JSON.parse(
  readFileSync(new URL('../package.json', import.meta.url), 'utf8'),
) as { version: string }

export { loadCaseCatalog } from './case-catalog.js'
export { type CaseEvent, type CaseFile, caseEventKey, loadCaseFile } from './case-file.js'
export { type Order, orderSchema } from './order.js'
export { scriptedRerouter } from './reroute/scripted-rerouter.js'
export { readCaseEvidence } from './tools/read-case-evidence.js'
export { submitEvidenceDraft } from './tools/submit-evidence-draft.js'

export default defineDomain({
  id: 'logistics',
  version,
  name: 'Logistics',
  description:
    'Releases a customer order for carriage when cargo, route, carrier, price and import rules all pass',
  materialsDirectory,
  vocabulary: {
    rootScope: 'order',
    scopes: ['order', 'cargoItem', 'leg'],
    roles: [...roles],
    invalidationTriggers: ['cargo', 'route', 'carrier', 'quote', 'documents'],
    classification: { scope: 'cargoItem', dimension: 'commodityGroups' },
    applicabilityDimensions: ['destinations', 'commodityGroups', 'customers'],
    lookupTableCategories: [...cargoCategorySchema.options],
    requiresApplicability: (ruleId) => !/^R\d{2}$/.test(ruleId),
  },
  caseSchema: orderSchema,
  cases: {
    idPrefix: 'LOG',
    read: readCase,
    identify: (order, caseId) => ({ ...order, shipmentId: `SHP-${caseId}` }),
  },
  factsOf,
  agents,
  evaluators: [transportReservation],
  tools: [getCase, searchCapacityOffers, checkPlan, readCaseEvidence, submitEvidenceDraft],
  investigations: [reroute],
  completion,
  presentation: presentationOf(referenceOf(materialsDirectory)),
})
