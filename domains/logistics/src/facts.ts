import { createHash } from 'node:crypto'
import { type CaseFacts, canonicalJson, type Facts } from '@durable-jev/domain-contract'
import type { CargoItem, Leg, Order } from './order.js'
import { type ReferenceData, referenceOf } from './reference-data.js'
import { longestExcursionMinutes } from './temperature-log.js'

function itemFacts(order: Order, item: CargoItem): Facts {
  const { length, width, height } = item.dimensionsMillimetres
  const documents = order.documents.filter((document) => document.cargoItemId === item.cargoItemId)
  const records = order.warehouseRecords.find((record) => record.cargoItemId === item.cargoItemId)
  return {
    ...item,
    shipmentId: order.shipmentId,
    volumeCubicCm: Math.ceil((length * width * height * item.quantity) / 1000),
    documentKinds: documents.map((document) => document.kind),
    documentTexts: Object.fromEntries(documents.map((document) => [document.kind, document.text])),
    inspectionNote: records?.inspectionNote,
    sensor: records?.sensor,
    temperatureLog:
      records && item.temperatureRange
        ? {
            readings: records.temperatureReadings.length,
            longestExcursionMinutes: longestExcursionMinutes(
              records.temperatureReadings,
              item.temperatureRange,
            ),
          }
        : undefined,
  }
}

function legFacts(leg: Leg, reference: ReferenceData): Facts {
  const destination = reference.locations.get(leg.destination)
  return {
    ...leg,
    originRegion: reference.locations.get(leg.origin)?.region,
    destinationRegion: destination?.region,
    transferHub: destination?.hubId ? reference.hubs.get(destination.hubId) : null,
    carrier: reference.carriers.get(leg.carrierId),
    vehicle: reference.vehicles.get(leg.vehicleId),
  }
}

function documentsVersion(order: Order): string {
  return createHash('sha256')
    .update(canonicalJson({ documents: order.documents, warehouseRecords: order.warehouseRecords }))
    .digest('hex')
    .slice(0, 12)
}

function orderFacts(order: Order, reference: ReferenceData): Facts {
  return {
    caseId: order.caseId,
    shipmentId: order.shipmentId,
    customerId: order.customerId,
    customer: reference.customers.get(order.customerId),
    destinationCountry: order.destinationCountry,
    deliveryWindow: order.deliveryWindow,
    handover: order.handover,
    quote: order.quote,
    documents: order.documents,
  }
}

/** What the rules can read about an order: the order itself and the reference data it points to. */
export function factsOf(
  order: Order,
  { materialsDirectory }: { materialsDirectory: string },
): CaseFacts {
  const reference = referenceOf(materialsDirectory)
  const facts = orderFacts(order, reference)
  const cargoItems = order.cargoItems.map((item) => {
    const itemFactsOf = itemFacts(order, item)
    return {
      scope: { kind: 'cargoItem' as const, cargoItemId: item.cargoItemId },
      facts: itemFactsOf,
      context: { item: itemFactsOf },
    }
  })
  const legs = order.legs.map((leg) => {
    const legFactsOf = legFacts(leg, reference)
    return {
      scope: { kind: 'leg' as const, legId: leg.legId },
      facts: legFactsOf,
      context: { leg: legFactsOf },
    }
  })
  return {
    entityVersions: { ...order.entityVersions, documents: documentsVersion(order) },
    root: { scope: { kind: 'order' }, facts },
    context: {
      order: facts,
      cargoItems: cargoItems.map((item) => item.facts),
      legs: legs.map((leg) => leg.facts),
    },
    collections: { cargoItem: cargoItems, leg: legs },
    selection: { destinations: [order.destinationCountry], customers: [order.customerId] },
  }
}
