import { z } from 'zod'

export const claimSchema = z.object({ caseId: z.string().min(1), amountCents: z.number().int() })

export type Claim = z.infer<typeof claimSchema>
