import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { z } from 'zod'
import { utcTimestampSchema } from './order.js'

const carrierSchema = z.object({
  carrierId: z.string().min(1),
  name: z.string().min(1),
  serviceRegions: z.array(z.string().min(1)),
  qualifications: z.array(z.string().min(1)),
  qualificationsValidUntil: utcTimestampSchema,
})

const vehicleSchema = z.object({
  vehicleId: z.string().min(1),
  carrierId: z.string().min(1),
  maxPayloadGrams: z.number().int().positive(),
  maxVolumeCubicCm: z.number().int().positive(),
  temperatureControlled: z.boolean(),
  minDeciCelsius: z.number().int().optional(),
  maxDeciCelsius: z.number().int().optional(),
})

const customerSchema = z.object({
  customerId: z.string().min(1),
  name: z.string().min(1),
  active: z.boolean(),
  creditLimitCents: z.number().int().nonnegative(),
  outstandingCents: z.number().int().nonnegative(),
  restrictionsText: z.string(),
})

const locationSchema = z.object({
  name: z.string().min(1),
  region: z.string().min(1),
  hubId: z.string().min(1).optional(),
})

const hubSchema = z.object({
  hubId: z.string().min(1),
  name: z.string().min(1),
  coldStorage: z.boolean(),
  securedCage: z.boolean(),
})

const capacityOfferSchema = z.object({
  offerId: z.string().min(1),
  carrierId: z.string().min(1),
  vehicleId: z.string().min(1),
  origin: z.string().min(1),
  destination: z.string().min(1),
  plannedDeparture: utcTimestampSchema,
  plannedArrival: utcTimestampSchema,
  priceCents: z.number().int().nonnegative(),
})

export type CapacityOffer = z.infer<typeof capacityOfferSchema>
type Carrier = z.infer<typeof carrierSchema>
type Vehicle = z.infer<typeof vehicleSchema>
type Customer = z.infer<typeof customerSchema>
type Location = z.infer<typeof locationSchema>
type Hub = z.infer<typeof hubSchema>

export interface ReferenceData {
  carriers: ReadonlyMap<string, Carrier>
  vehicles: ReadonlyMap<string, Vehicle>
  customers: ReadonlyMap<string, Customer>
  locations: ReadonlyMap<string, Location>
  hubs: ReadonlyMap<string, Hub>
  capacityOffers: ReadonlyMap<string, CapacityOffer>
}

function readList<T>(
  directory: string,
  file: string,
  schema: z.ZodType<T>,
  key: (item: T) => string,
) {
  const items = z.array(schema).parse(JSON.parse(readFileSync(join(directory, file), 'utf8')))
  return new Map(items.map((item) => [key(item), item]))
}

function loadReferenceData(mockDataDirectory: string): ReferenceData {
  return {
    carriers: readList(mockDataDirectory, 'carriers.json', carrierSchema, (item) => item.carrierId),
    vehicles: readList(mockDataDirectory, 'vehicles.json', vehicleSchema, (item) => item.vehicleId),
    customers: readList(
      mockDataDirectory,
      'customers.json',
      customerSchema,
      (item) => item.customerId,
    ),
    locations: readList(mockDataDirectory, 'locations.json', locationSchema, (item) => item.name),
    hubs: readList(mockDataDirectory, 'hubs.json', hubSchema, (item) => item.hubId),
    capacityOffers: readList(
      mockDataDirectory,
      'capacity-offers.json',
      capacityOfferSchema,
      (item) => item.offerId,
    ),
  }
}

const loaded = new Map<string, ReferenceData>()

/** The reference data in `mock-data` of a materials folder, read once per folder. */
export function referenceOf(materialsDirectory: string): ReferenceData {
  const cached = loaded.get(materialsDirectory)
  if (cached) return cached
  const reference = loadReferenceData(join(materialsDirectory, 'mock-data'))
  loaded.set(materialsDirectory, reference)
  return reference
}
