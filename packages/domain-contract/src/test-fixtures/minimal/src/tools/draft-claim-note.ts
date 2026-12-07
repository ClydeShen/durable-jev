import { z } from 'zod'
import { defineTool, type ToolCallContext } from '../../../../index.js'
import type { Claim } from '../claim.js'

export const draftClaimNote = defineTool({
  id: 'draft-claim-note',
  description:
    'Records a draft note on the claim for a reviewer to confirm. Use it once per finding; repeating the same note stores one draft.',
  mode: 'draft',
  input: z.object({
    note: z.string().min(1).meta({ description: 'The finding, one sentence' }),
  }),
  output: z.object({ draftId: z.string() }),
  examples: [{ note: 'The amount matches the repair estimate' }],
  activity: 'Drafts a note for the reviewer',
  create:
    ({ durable }) =>
    (input, call: ToolCallContext<Claim>) =>
      durable.once(
        {
          operationId: `${call.investigation.id}/${input.note}`,
          kind: 'draft-note',
          request: input,
        },
        () => ({ draftId: `${call.case.caseId}/${input.note}` }),
      ).result,
})
