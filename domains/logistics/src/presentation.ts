import type { DomainPresentation } from '@durable-jev/domain-contract'
import { cargoCategorySchema } from './order.js'
import type { ReferenceData } from './reference-data.js'

const handoverChoices = ['dock', 'curbside', 'customerSite']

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

export function presentationOf(reference: ReferenceData): DomainPresentation {
  return {
    caseName: { singular: 'order', plural: 'orders' },
    fieldLabels: {
      customerId: 'Customer',
      destinationCountry: 'Destination country',
      handover: 'Handover',
      'quote.amountCents': 'Quote (cents)',
      'deliveryWindow.from': 'Deliver from (UTC)',
      'deliveryWindow.to': 'Deliver by (UTC)',
    },
    summaryFields: ['customerId', 'destinationCountry', 'deliveryWindow.to'],
    statusLabels: {
      SUBMITTED: 'Submitted',
      EVALUATING: 'Evaluating',
      ON_HOLD: 'On hold',
      AWAITING_HUMAN: 'Action required',
      READY: 'Ready to dispatch',
      COMPLETED: 'Dispatched',
      TECHNICAL_FAILURE: 'Technical failure',
    },
    roleLabels: {
      transportPlanner: 'Transport planner',
      complianceReviewer: 'Compliance reviewer',
      qualityReviewer: 'Quality reviewer',
      commercialManager: 'Commercial manager',
      warehouseOperator: 'Warehouse operator',
      dispatcher: 'Dispatcher',
      technicalEvaluator: 'Technical evaluator',
    },
    caseFacts: [
      { label: 'Cargo', path: 'cargoItems', unit: 'item' },
      { label: 'Legs', path: 'legs' },
    ],
    completionAction: {
      label: 'Confirm dispatch',
      nextStep: 'confirms dispatch',
      doneLabel: '✓ Dispatched',
    },
    investigation: {
      agentLabel: 'Transport planning agent',
      lead: 'Carrier of {legId} cancelled. The helper proposes a replacement; the order changes only when the transport planner confirms.',
      confirmLabel: 'Confirm reroute',
      nextStep: 'confirms the reroute',
      proposalFields: [
        { path: 'offerId', label: 'Reroute to', format: 'chip' },
        { path: 'carrierId', label: 'Carrier' },
        { path: 'vehicleId', label: 'Vehicle' },
        { path: 'plannedDeparture', label: 'Planned departure', format: 'time' },
        { path: 'plannedArrival', label: 'Planned arrival', format: 'time' },
        { path: 'extraCostCents', label: 'Extra cost', format: 'money' },
        { path: 'checks', label: 'Rule pre-checks', format: 'checks' },
        { path: 'rationale', label: "The helper's reasoning", format: 'reasoning' },
      ],
    },
    entryForm: {
      options: entryOptions(reference),
      fields: [
        {
          path: 'customerId',
          label: 'Customer',
          type: 'choice',
          choices: [...reference.customers.keys()],
          required: true,
        },
        { path: 'destinationCountry', label: 'Destination country', type: 'text', required: true },
        {
          path: 'handover',
          label: 'Handover',
          type: 'choice',
          choices: handoverChoices,
          required: true,
        },
        { path: 'quote.amountCents', label: 'Quote (cents)', type: 'number', required: true },
        { path: 'deliveryWindow.from', label: 'Deliver from (UTC)', type: 'date', required: true },
        { path: 'deliveryWindow.to', label: 'Deliver by (UTC)', type: 'date', required: true },
      ],
    },
  }
}
