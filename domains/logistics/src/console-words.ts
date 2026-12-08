import type { DomainPresentation } from '@durable-jev/domain-contract'

export const consoleWords: Pick<
  DomainPresentation,
  | 'scopes'
  | 'changeLabels'
  | 'refusalTexts'
  | 'eventTexts'
  | 'checkNotes'
  | 'operators'
  | 'evidenceLabels'
  | 'serviceControlRoles'
> = {
  scopes: {
    cargoItem: { rule: 'for each cargo item', name: 'item', idPath: 'cargoItemId' },
    leg: { rule: 'for each leg', name: 'leg', idPath: 'legId' },
  },
  changeLabels: {
    cargo: 'cargo',
    route: 'route',
    carrier: 'carrier',
    quote: 'quote',
    documents: 'documents',
  },
  refusalTexts: {
    ROLE_NOT_ALLOWED: 'Only the dispatcher can confirm dispatch. Switch to the dispatcher.',
    ALREADY_COMPLETED: 'This case has already been dispatched.',
  },
  eventTexts: {
    'case.completed': {
      short: '{confirmedBy} confirmed dispatch of revision r{caseRevision}',
      narration: 'Dispatcher {confirmedBy} confirms dispatch',
      label: 'Dispatched',
      toast: 'Dispatch confirmed',
    },
    'investigation.started': {
      short: 'The carrier of {incident.legId} cancelled; searching for a replacement',
      narration:
        'The carrier of {incident.legId} cancelled: the transport planning agent starts an investigation to find a replacement',
      toast: 'Transport agent notified; it is investigating',
    },
    'investigation.proposed': {
      short: 'Proposes rerouting to {proposal.offerId}',
      narration:
        'The helper proposes a reroute (see the investigation card above) and waits for the transport planner; the order does not change until then',
    },
    'investigation.confirmed': {
      short: 'Decided by {decidedBy.id}',
      narration:
        'The transport planner confirms the reroute: the order gets a new revision, and rules that use the route, carrier or quote are decided again',
      label: 'Reroute confirmed',
      toast: 'Reroute confirmed; the affected agents are evaluating again',
    },
    'investigation.rejected': {
      short: 'Decided by {decidedBy.id}',
      label: 'Reroute rejected',
      toast: 'Reroute proposal rejected',
    },
  },
  checkNotes: {
    mixing:
      "Compares the mix of every item's categories in the order with the policy's mixing table: a forbidden mix fails, and a mix that needs a qualification checks each leg's carrier for it.",
  },
  evidenceLabels: {
    loadScanId: 'Load scan ID',
    sealNumber: 'Seal number',
    deliveryNoteRef: 'Delivery note number',
    recipientName: "Recipient's name",
    newPackagingId: 'New packaging ID',
    photoRef: 'Photo reference',
    retestDeciCelsius: 'Retest temperature (0.1 °C)',
  },
  serviceControlRoles: ['technicalEvaluator'],
  operators: {
    byRole: {
      transportPlanner: 'pat',
      complianceReviewer: 'alice',
      qualityReviewer: 'bob',
      commercialManager: 'carol',
      warehouseOperator: 'wen',
      dispatcher: 'dee',
      technicalEvaluator: 'eve',
    },
    initialRole: 'warehouseOperator',
  },
}
