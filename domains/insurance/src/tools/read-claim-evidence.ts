import { defineTool, type ToolCallContext } from '@durable-jev/domain-contract'
import { z } from 'zod'
import type { Claim } from '../claim.js'

export const readClaimEvidence = defineTool({
  id: 'read-claim-evidence',
  description:
    'Reads the incident summary, police report summary, repair notes, and damage items for the claim under investigation. Use before proposing an adjustment; does not read other claims.',
  mode: 'read',
  input: z.object({
    includeDamageItems: z
      .boolean()
      .meta({ description: 'Whether to include the itemized damage line items' }),
  }),
  output: z.object({
    caseId: z.string(),
    claimedAmountCents: z.number().int(),
    deductibleCents: z.number().int(),
    coverageLimitCents: z.number().int(),
    incidentSummary: z.string(),
    policeReportSummary: z.string(),
    repairShopNotes: z.string(),
    damageItems: z.array(
      z.object({
        itemId: z.string(),
        component: z.string(),
        estimatedCents: z.number().int(),
        preExistingWear: z.boolean(),
      }),
    ),
  }),
  examples: [{ includeDamageItems: true }],
  activity: 'Reads claim evidence (damage items included: {includeDamageItems})',
  create: () => (input, call: ToolCallContext<Claim>) => ({
    caseId: call.case.caseId,
    claimedAmountCents: call.case.claimedAmountCents,
    deductibleCents: call.case.deductibleCents,
    coverageLimitCents: call.case.coverageLimitCents,
    incidentSummary: call.case.incidentSummary,
    policeReportSummary: call.case.policeReportSummary,
    repairShopNotes: call.case.repairShopNotes,
    damageItems: input.includeDamageItems ? call.case.damageItems : [],
  }),
})
