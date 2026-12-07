import type { CheckStatus } from '@durable-jev/agent-api'

/** The logistics order as the coordinator accepts and serves it; these types mirror its JSON. */

export type CargoCategory = 'general' | 'coldChain' | 'controlled'

export type OrderStatus =
  | 'SUBMITTED'
  | 'EVALUATING'
  | 'ON_HOLD'
  | 'AWAITING_HUMAN'
  | 'READY_TO_DISPATCH'
  | 'DISPATCHED'
  | 'REJECTED'
  | 'TECHNICAL_FAILURE'

export interface CargoItem {
  cargoItemId: string
  description: string
  declaredCategories: CargoCategory[]
  controlledClass?: string
  quantity: number
  weightGrams: number
  dimensionsMillimetres: { length: number; width: number; height: number }
  temperatureRange?: { minDeciCelsius: number; maxDeciCelsius: number }
}

export interface Leg {
  legId: string
  sequence: number
  origin: string
  destination: string
  transferHubId?: string
  carrierId: string
  vehicleId: string
  plannedDeparture: string
  plannedArrival: string
}

type DocumentKind =
  | 'transportInstructions'
  | 'packingList'
  | 'safetyDataSheet'
  | 'inspectionChecklist'
  | 'temperatureLog'
  | 'customerRestrictions'
  | 'controlledDeclaration'
  | 'importPermit'
  | 'productRegistration'
  | 'healthCertificate'
  | 'certificateOfOrigin'
  | 'batteryTestSummary'
  | 'commercialInvoice'

export interface Shipment {
  caseId: string
  correlationId: string
  shipmentId: string
  customerId: string
  /** ISO 3166 alpha-2 code of the country whose import requirements apply. */
  destinationCountry: string
  caseRevision: number
  entityVersions: { cargo: number; route: number; carrier: number; quote: number }
  cargoItems: CargoItem[]
  legs: Leg[]
  deliveryWindow: { from: string; to: string }
  handover: 'dock' | 'curbside' | 'customerSite'
  quote: { amountCents: number; extraCostCents: number; currency: string }
  documents: {
    documentId: string
    kind: DocumentKind
    cargoItemId?: string
    version: number
    text: string
    extractedFields: Record<string, unknown>
    source: string
  }[]
  warehouseRecords: {
    cargoItemId: string
    inspectionNote?: string
    sensor?: { sensorId: string; calibrated: boolean; lastRecordAt: string }
    temperatureReadings: { at: string; deciCelsius: number }[]
  }[]
}

interface Customer {
  customerId: string
  name: string
  restrictions: string
}

interface Carrier {
  carrierId: string
  name: string
}

interface Vehicle {
  vehicleId: string
  carrierId: string
  temperatureControlled: boolean
}

/** The reference choices an order is entered with. */
export interface OrderOptions {
  customers: Customer[]
  carriers: Carrier[]
  vehicles: Vehicle[]
  locations: string[]
}

/** An incident reported on a leg. */
export interface Incident {
  type: string
  legId: string
}

/** A rerouting an investigation proposes. */
export interface RerouteProposal {
  legId: string
  offerId: string
  carrierId: string
  vehicleId: string
  plannedDeparture: string
  plannedArrival: string
  extraCostCents: number
  rationale: string
  checks: { ruleId: string; title: string; scope: string; status: CheckStatus }[]
}
