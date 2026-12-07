import { z } from 'zod'

const identifier = z.string().min(1)
const revision = z.number().int().positive()
const utcTimestamp = z.iso.datetime({ offset: false })
const positiveInteger = z.number().int().positive()

export const cargoCategorySchema = z.enum(['general', 'coldChain', 'controlled'])

const temperatureRangeSchema = z
  .object({ minDeciCelsius: z.number().int(), maxDeciCelsius: z.number().int() })
  .refine((range) => range.minDeciCelsius <= range.maxDeciCelsius, 'min must not exceed max')

const timeWindowSchema = z
  .object({ from: utcTimestamp, to: utcTimestamp })
  .refine((window) => window.from <= window.to, 'from must not be after to')

const cargoItemSchema = z.object({
  cargoItemId: identifier,
  description: z.string(),
  declaredCategories: z.array(cargoCategorySchema).min(1),
  controlledClass: z.string().optional(),
  quantity: positiveInteger,
  weightGrams: positiveInteger,
  dimensionsMillimetres: z.object({
    length: positiveInteger,
    width: positiveInteger,
    height: positiveInteger,
  }),
  temperatureRange: temperatureRangeSchema.optional(),
})
export type CargoItem = z.infer<typeof cargoItemSchema>

const legSchema = z.object({
  legId: identifier,
  sequence: positiveInteger,
  origin: z.string().min(1),
  destination: z.string().min(1),
  transferHubId: identifier.optional(),
  carrierId: identifier,
  vehicleId: identifier,
  plannedDeparture: utcTimestamp,
  plannedArrival: utcTimestamp,
})
export type Leg = z.infer<typeof legSchema>

const quoteSchema = z.object({
  amountCents: z.number().int().nonnegative(),
  extraCostCents: z.number().int().nonnegative(),
  currency: z.string().length(3),
})

const documentKindSchema = z.enum([
  'transportInstructions',
  'packingList',
  'safetyDataSheet',
  'inspectionChecklist',
  'temperatureLog',
  'customerRestrictions',
  'controlledDeclaration',
  'importPermit',
  'productRegistration',
  'healthCertificate',
  'certificateOfOrigin',
  'batteryTestSummary',
  'commercialInvoice',
])

const caseDocumentSchema = z.object({
  documentId: identifier,
  kind: documentKindSchema,
  cargoItemId: identifier.optional(),
  version: revision,
  text: z.string(),
  extractedFields: z.record(z.string(), z.unknown()),
  source: z.string().min(1),
})

const warehouseRecordSchema = z.object({
  cargoItemId: identifier,
  inspectionNote: z.string().optional(),
  sensor: z
    .object({
      sensorId: z.string().min(1),
      calibrated: z.boolean(),
      lastRecordAt: utcTimestamp,
    })
    .optional(),
  temperatureReadings: z.array(z.object({ at: utcTimestamp, deciCelsius: z.number().int() })),
})

const entityVersionsSchema = z.object({
  cargo: revision,
  route: revision,
  carrier: revision,
  quote: revision,
})

/** The case of the logistics domain: one customer order to carry. */
export const orderSchema = z
  .object({
    caseId: identifier,
    correlationId: identifier,
    shipmentId: identifier,
    customerId: identifier,
    /** ISO 3166 alpha-2 code of the country whose import requirements apply. */
    destinationCountry: z.string().regex(/^[A-Z]{2}$/),
    caseRevision: revision,
    entityVersions: entityVersionsSchema,
    cargoItems: z.array(cargoItemSchema).min(1),
    legs: z.array(legSchema).min(1).max(3),
    deliveryWindow: timeWindowSchema,
    handover: z.enum(['dock', 'curbside', 'customerSite']),
    quote: quoteSchema,
    documents: z.array(caseDocumentSchema),
    warehouseRecords: z.array(warehouseRecordSchema),
  })
  .refine(
    (order) => order.legs.every((leg, index) => leg.sequence === index + 1),
    'legs must be ordered by sequence starting at 1',
  )
export type Order = z.infer<typeof orderSchema>

export { utcTimestamp as utcTimestampSchema }
