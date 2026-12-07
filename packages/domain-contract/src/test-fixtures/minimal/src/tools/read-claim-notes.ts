import { z } from 'zod'
import { defineTool, type ToolCallContext } from '../../../../index.js'
import type { Claim } from '../claim.js'

export const readClaimNotes = defineTool({
  id: 'read-claim-notes',
  description:
    'Reads the notes recorded for the claim under investigation. Use it before judging the claim; it does not search other claims.',
  mode: 'read',
  input: z.object({
    limit: z.number().int().min(1).max(20).meta({ description: 'How many of the newest notes' }),
  }),
  output: z.object({ caseId: z.string(), notes: z.array(z.string()) }),
  examples: [{ limit: 5 }],
  activity: 'Reads the newest {limit} claim notes',
  create: () => (_input, call: ToolCallContext<Claim>) => ({ caseId: call.case.caseId, notes: [] }),
})
