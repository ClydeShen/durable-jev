import type { EntryForm, EntrySection } from '@durable-jev/domain-contract'
import { cargoCategorySchema } from './order.js'
import type { ReferenceData } from './reference-data.js'

const categoryLabels: Record<string, string> = {
  general: 'General',
  coldChain: 'Cold chain',
  controlled: 'Controlled',
}

const handoverLabels: Record<string, string> = {
  dock: 'Loading dock',
  curbside: 'Curbside',
  customerSite: 'Customer site',
}

const documentKindLabels: Record<string, string> = {
  transportInstructions: 'Transport instructions',
  packingList: 'Packing list',
  safetyDataSheet: 'Safety data sheet',
  inspectionChecklist: 'Inspection checklist',
  temperatureLog: 'Temperature log',
  customerRestrictions: 'Customer restrictions',
  controlledDeclaration: 'Controlled goods declaration',
  importPermit: 'Import permit',
  productRegistration: 'Product registration',
  healthCertificate: 'Health certificate',
  certificateOfOrigin: 'Certificate of origin',
  batteryTestSummary: 'Battery test summary',
  commercialInvoice: 'Commercial invoice',
}

const choicesOf = (labels: Record<string, string>) =>
  Object.entries(labels).map(([value, label]) => ({ value, label }))

type Choices = { value: string; label: string; group?: string; note?: string }[]

const customerChoices = (reference: ReferenceData): Choices =>
  [...reference.customers.values()].map((customer) => ({
    value: customer.customerId,
    label: customer.name,
    note: customer.restrictionsText,
  }))

const carrierChoices = (reference: ReferenceData): Choices =>
  [...reference.carriers.values()].map((carrier) => ({
    value: carrier.carrierId,
    label: carrier.name,
  }))

const vehicleChoices = (reference: ReferenceData): Choices =>
  [...reference.vehicles.values()].map((vehicle) => ({
    value: vehicle.vehicleId,
    group: vehicle.carrierId,
    label: `${vehicle.vehicleId}${vehicle.temperatureControlled ? ' (temperature controlled)' : ''}`,
  }))

const customerSection = (customers: Choices): EntrySection => ({
  title: 'Customer and delivery',
  fields: [
    {
      path: 'customerId',
      label: 'Customer',
      type: 'choice',
      choices: customers,
      noteLabel: "Customer's delivery restrictions",
    },
    {
      path: 'destinationCountry',
      label: 'Destination country',
      type: 'text',
      required: true,
      uppercase: true,
      pattern: '[A-Z]{2}',
      maxLength: 2,
    },
    { path: 'handover', label: 'Handover', type: 'choice', choices: choicesOf(handoverLabels) },
    {
      path: 'quote.amountCents',
      label: 'Quote',
      type: 'number',
      suffixPath: 'quote.currency',
      scale: 100,
      step: 0.01,
      min: 0,
      required: true,
    },
    { path: 'deliveryWindow.from', label: 'Deliver from (UTC)', type: 'time', required: true },
    { path: 'deliveryWindow.to', label: 'Deliver by (UTC)', type: 'time', required: true },
  ],
})

const cargoSection: EntrySection = {
  title: 'Cargo',
  repeat: {
    path: 'cargoItems',
    idPath: 'cargoItemId',
    fields: [
      { path: 'description', label: 'Description', type: 'text', multiline: true, wide: true },
      {
        path: 'declaredCategories',
        label: 'Category',
        type: 'tags',
        choices: choicesOf(categoryLabels),
      },
      { path: 'quantity', label: 'Quantity', type: 'number', min: 1, required: true },
      {
        path: 'weightGrams',
        label: 'Total weight (kg)',
        type: 'number',
        scale: 1000,
        step: 0.001,
        min: 0.001,
        required: true,
      },
      {
        path: 'temperatureRange.minDeciCelsius',
        toPath: 'temperatureRange.maxDeciCelsius',
        label: 'Temperature range (°C)',
        type: 'range',
        scale: 10,
        step: 0.1,
      },
    ],
  },
}

const legsSection = (carriers: Choices, vehicles: Choices, locations: Choices): EntrySection => ({
  title: 'Legs',
  repeat: {
    path: 'legs',
    idPath: 'legId',
    headline: { fromPath: 'origin', toPath: 'destination' },
    fields: [
      { path: 'origin', label: 'From', type: 'choice', choices: locations, currentFirst: true },
      {
        path: 'destination',
        label: 'To',
        type: 'choice',
        choices: locations,
        currentFirst: true,
      },
      { path: 'carrierId', label: 'Carrier', type: 'choice', choices: carriers },
      {
        path: 'vehicleId',
        label: 'Vehicle',
        type: 'choice',
        choices: vehicles,
        groupBy: 'carrierId',
      },
      { path: 'plannedDeparture', label: 'Planned departure (UTC)', type: 'time', required: true },
      { path: 'plannedArrival', label: 'Planned arrival (UTC)', type: 'time', required: true },
    ],
  },
})

const documentsSection: EntrySection = {
  title: 'Documents',
  list: {
    path: 'documents',
    titlePath: 'kind',
    titleLabels: documentKindLabels,
    tagPath: 'cargoItemId',
    textPath: 'text',
    empty: 'This sample has no documents.',
  },
}

const summaryRows: EntryForm['summary'] = [
  { label: 'Customer', path: 'customerId' },
  { label: 'Destination', path: 'destinationCountry' },
  {
    label: 'Cargo',
    path: 'cargoItems',
    format: 'count',
    unit: 'item',
    total: { path: 'weightGrams', scale: 1000, unit: 'kg' },
  },
  { label: 'Deliver from', path: 'deliveryWindow.from', format: 'time' },
  { label: 'Deliver by', path: 'deliveryWindow.to', format: 'time' },
  { label: 'Quote', path: 'quote.amountCents', format: 'money', currencyPath: 'quote.currency' },
  { label: 'Route', path: 'legs', format: 'route', fromPath: 'origin', toPath: 'destination' },
]

export function entryFormOf(reference: ReferenceData): EntryForm {
  const locations = [...reference.locations.keys()].map((value) => ({ value, label: value }))
  return {
    options: entryOptions(reference),
    sections: [
      customerSection(customerChoices(reference)),
      cargoSection,
      legsSection(carrierChoices(reference), vehicleChoices(reference), locations),
      documentsSection,
    ],
    summary: summaryRows,
    sampleTags: [
      { path: 'cargoItems.declaredCategories', labels: categoryLabels },
      { path: 'legs', minCount: 2, unit: 'leg' },
    ],
  }
}

/** The reference choices an order is entered with: who orders it, who carries it, and where. */
function entryOptions(reference: ReferenceData) {
  return {
    customers: [...reference.customers.values()].map((customer) => ({
      customerId: customer.customerId,
      name: customer.name,
      restrictions: customer.restrictionsText,
    })),
    carriers: [...reference.carriers.values()].map(({ carrierId, name }) => ({ carrierId, name })),
    vehicles: [...reference.vehicles.values()].map(
      ({ vehicleId, carrierId, temperatureControlled }) => ({
        vehicleId,
        carrierId,
        temperatureControlled,
      }),
    ),
    locations: [...reference.locations.keys()],
    cargoCategories: cargoCategorySchema.options,
  }
}
