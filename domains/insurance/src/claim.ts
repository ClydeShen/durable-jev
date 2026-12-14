import { z } from 'zod'

const damageItemSchema = z.object({
  itemId: z.string().min(1),
  component: z.string().min(1),
  estimatedCents: z.number().int().nonnegative(),
  preExistingWear: z.boolean(),
})

export const claimSchema = z.object({
  caseId: z.string().min(1),
  correlationId: z.string().min(1),
  caseRevision: z.number().int().positive(),
  entityVersions: z.object({
    policy: z.number().int().nonnegative(),
    incident: z.number().int().nonnegative(),
    estimate: z.number().int().nonnegative(),
  }),
  policyNumber: z.string().min(1),
  coverageTier: z.enum(['basic', 'comprehensive']),
  policyActive: z.boolean(),
  deductibleCents: z.number().int().nonnegative(),
  coverageLimitCents: z.number().int().positive(),
  claimType: z.enum(['collision', 'glass', 'theft']),
  claimedAmountCents: z.number().int().nonnegative(),
  incidentDate: z.string().min(1),
  incidentSummary: z.string().min(1),
  policeReportSummary: z.string().min(1),
  repairShopNotes: z.string().min(1),
  priorClaimsLast12Months: z.number().int().nonnegative(),
  damageItems: z.array(damageItemSchema).min(1),
})

export type Claim = z.infer<typeof claimSchema>
