import { describe, expect, it } from 'vitest'
import { orderSchema } from './order.js'

function leg(sequence: number) {
  return {
    legId: `LEG-${sequence}`,
    sequence,
    origin: 'Warehouse A',
    destination: 'Hub B',
    carrierId: 'CAR-1',
    vehicleId: 'VEH-1',
    plannedDeparture: '2026-11-02T08:00:00Z',
    plannedArrival: '2026-11-02T12:00:00Z',
  }
}

const order = {
  caseId: 'LOG-001',
  correlationId: 'corr-LOG-001',
  shipmentId: 'SHP-001',
  customerId: 'CUS-1',
  destinationCountry: 'NZ',
  caseRevision: 1,
  entityVersions: { cargo: 1, route: 1, carrier: 1, quote: 1 },
  cargoItems: [
    {
      cargoItemId: 'ITEM-1',
      description: 'Office chairs, flat packed',
      declaredCategories: ['general'],
      quantity: 20,
      weightGrams: 180_000,
      dimensionsMillimetres: { length: 1200, width: 800, height: 1000 },
    },
  ],
  legs: [leg(1)],
  deliveryWindow: { from: '2026-11-02T10:00:00Z', to: '2026-11-02T18:00:00Z' },
  handover: 'dock',
  quote: { amountCents: 120_000, extraCostCents: 0, currency: 'NZD' },
  documents: [],
  warehouseRecords: [],
}

describe('orderSchema', () => {
  it('accepts a complete order', () => {
    expect(orderSchema.safeParse(order).success).toBe(true)
  })

  it('allows at most three legs in sequence order', () => {
    const fourLegs = { ...order, legs: [leg(1), leg(2), leg(3), leg(4)] }
    expect(orderSchema.safeParse({ ...order, legs: [leg(1), leg(2), leg(3)] }).success).toBe(true)
    expect(orderSchema.safeParse(fourLegs).success).toBe(false)
    expect(orderSchema.safeParse({ ...order, legs: [leg(2)] }).success).toBe(false)
    expect(orderSchema.safeParse({ ...order, legs: [leg(1), leg(3)] }).success).toBe(false)
  })

  it('keeps weights in integer grams', () => {
    const [item] = order.cargoItems
    const fractional = { ...order, cargoItems: [{ ...item, weightGrams: 180.5 }] }
    const zero = { ...order, cargoItems: [{ ...item, weightGrams: 0 }] }
    expect(orderSchema.safeParse(fractional).success).toBe(false)
    expect(orderSchema.safeParse(zero).success).toBe(false)
  })
})
