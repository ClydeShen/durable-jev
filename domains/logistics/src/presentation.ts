import type { DomainPresentation } from '@durable-jev/domain-contract'
import { consoleWords } from './console-words.js'
import { entryFormOf } from './entry-form.js'
import type { ReferenceData } from './reference-data.js'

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
      statusLabels: {
        RUNNING: 'Investigating',
        PROPOSED: 'Awaiting the planner',
        ESCALATED: 'Handed to a person',
        CONFIRMED: 'Reroute confirmed',
        REJECTED: 'Rejected',
        STALE: 'Out of date',
      },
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
    entryForm: entryFormOf(reference),
    ...consoleWords,
  }
}
