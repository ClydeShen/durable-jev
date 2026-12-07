import { z } from 'zod'
import { defineInvestigation, investigationResultToolId } from '../../../../index.js'
import type { Claim } from '../claim.js'

export const reviewClaim = defineInvestigation({
  id: 'review-claim',
  owner: 'review',
  description: 'Finds the amount a reviewer should approve when the claimed amount is too high',
  instructions:
    'You assist a claims reviewer. Read the notes, then propose the amount to approve or escalate.',
  task: 'Propose the amount to approve for the claim, or escalate when the notes do not support one.',
  tools: ['read-claim-notes', 'draft-claim-note'],
  incident: z.object({ reason: z.string() }),
  proposal: z.object({ amountCents: z.number().int().nonnegative() }),
  activity: {
    propose: 'The helper proposes approving {amountCents} cents',
    escalate: 'The helper hands the claim to a reviewer',
  },
  deciderRole: 'reviewer',
  revisionOf: (_claim: Claim, proposal) => ({ amountCents: proposal.amountCents }),
  scripted: (results) =>
    results.some((result) => result.tool === 'read-claim-notes')
      ? {
          call: investigationResultToolId,
          args: { decision: 'escalate', rationale: 'No notes' },
        }
      : { call: 'read-claim-notes', args: { limit: 5 } },
})
