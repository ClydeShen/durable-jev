import { canonicalJson, type DraftToolCallContext, defineTool } from '@durable-jev/domain-contract'
import { z } from 'zod'
import type { Claim } from '../claim.js'

export const draftSettlementNote = defineTool({
  id: 'draft-settlement-note',
  description:
    'Records an idempotent draft settlement note for a claims adjuster to review. Use once per distinct finding; do not use for routine read checks.',
  mode: 'draft',
  input: z.object({
    note: z.string().min(1).meta({ description: 'Concise finding for the adjuster' }),
    recommendedAction: z
      .enum(['adjust', 'escalate'])
      .meta({ description: 'Whether to propose an amount adjustment or escalate' }),
  }),
  output: z.object({
    draftId: z.string(),
    recorded: z.boolean(),
  }),
  examples: [
    {
      note: 'Exclude pre-existing brake wear item from the proposed settlement amount',
      recommendedAction: 'adjust',
    },
  ],
  activity: 'Drafts a settlement note ({recommendedAction})',
  create:
    ({ durable }) =>
    (input, call: DraftToolCallContext<Claim>) =>
      durable.once(
        {
          operationId: `${call.investigation.id}:${canonicalJson(input)}`,
          kind: 'draft-settlement-note',
          request: input,
        },
        () => {
          const draftId = `${call.case.caseId}:${input.recommendedAction}`
          call.record('settlement.note_drafted', {
            draftId,
            recommendedAction: input.recommendedAction,
            note: input.note,
          })
          return { draftId, recorded: true }
        },
      ).result,
})
