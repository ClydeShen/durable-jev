import type { DomainPresentation } from '@durable-jev/domain-contract'

export const insurancePresentation: DomainPresentation = {
  caseName: {
    singular: 'claim',
    plural: 'claims',
  },
  fieldLabels: {
    caseId: 'Claim ID',
    policyNumber: 'Policy number',
    coverageTier: 'Coverage tier',
    claimType: 'Claim type',
    claimedAmountCents: 'Claimed amount (cents)',
    deductibleCents: 'Deductible (cents)',
    coverageLimitCents: 'Coverage limit (cents)',
    incidentDate: 'Incident date',
    priorClaimsLast12Months: 'Prior claims (12 months)',
  },
  summaryFields: ['policyNumber', 'claimType', 'claimedAmountCents', 'coverageTier'],
  statusLabels: {
    SUBMITTED: 'Submitted',
    EVALUATING: 'Assessing claim',
    ON_HOLD: 'On hold',
    AWAITING_HUMAN: 'Awaiting adjuster',
    READY: 'Ready to settle',
    COMPLETED: 'Settled',
    TECHNICAL_FAILURE: 'Technical failure',
  },
  roleLabels: {
    claimsAdjuster: 'Claims adjuster',
    seniorUnderwriter: 'Senior underwriter',
  },
  caseFacts: [
    { label: 'Policy', path: 'policyNumber' },
    { label: 'Tier', path: 'coverageTier' },
    { label: 'Damage items', path: 'damageItems', unit: 'item' },
  ],
  completionAction: {
    label: 'Approve settlement',
    nextStep: 'Confirm settlement approval for the motor claim',
    doneLabel: 'Settlement approved',
  },
  investigation: {
    agentLabel: 'Loss Assessment',
    lead: 'Disputed claim review: {reason}',
    confirmLabel: 'Confirm adjustment',
    nextStep: 'Confirm or reject the proposed claim adjustment',
    proposalFields: [
      { path: 'adjustedAmountCents', label: 'Adjusted amount', format: 'money' },
      { path: 'summary', label: 'Assessment summary', format: 'text' },
    ],
    statusLabels: {
      RUNNING: 'Investigating',
      PROPOSED: 'Adjustment proposed',
      ESCALATED: 'Escalated to adjuster',
      CONFIRMED: 'Adjustment confirmed',
      REJECTED: 'Adjustment rejected',
      STALE: 'Superseded by revision',
    },
  },
  scopes: {
    damageItem: {
      rule: 'for each damage item',
      name: 'damage item',
      idPath: 'itemId',
    },
  },
  changeLabels: {
    policy: 'Policy terms',
    incident: 'Incident report',
    estimate: 'Repair estimate',
  },
  operators: {
    byRole: {
      claimsAdjuster: 'Maya Patel',
      seniorUnderwriter: 'David Chen',
    },
  },
  evidenceLabels: {
    repairEstimateId: 'Repair estimate reference',
    settlementSummary: 'Settlement summary',
  },
}
