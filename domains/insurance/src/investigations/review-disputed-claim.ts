import {
  defineInvestigation,
  investigationResultToolId,
  type ToolCallContext,
} from '@durable-jev/domain-contract'
import { z } from 'zod'
import type { Claim } from '../claim.js'

const incidentSchema = z.object({
  reason: z.string().min(1),
  disputedItemId: z.string().min(1).optional(),
})

const proposalSchema = z.object({
  adjustedAmountCents: z.number().int().nonnegative(),
  summary: z.string().min(1),
})

function nextEstimatePatch(claim: Claim, adjustedAmountCents: number) {
  return {
    claimedAmountCents: adjustedAmountCents,
    caseRevision: claim.caseRevision + 1,
    entityVersions: {
      ...claim.entityVersions,
      estimate: claim.entityVersions.estimate + 1,
    },
  }
}

export const reviewDisputedClaim = defineInvestigation({
  id: 'review-disputed-claim',
  owner: 'assessment',
  description:
    'Investigates disputed repair items or narrative inconsistencies and proposes a settlement adjustment or adjuster escalation',
  instructions:
    'You assist a motor claims adjuster. Inspect the claim evidence, draft a concise note if appropriate, and propose an adjusted settlement amount that satisfies policy rules or escalate.',
  task: 'Review the disputed motor claim and propose an eligible adjusted amount or escalate to a claims adjuster.',
  tools: ['read-claim-evidence', 'draft-settlement-note'],
  incident: incidentSchema,
  proposal: proposalSchema,
  activity: {
    propose: 'Proposes an adjusted settlement of {adjustedAmountCents} cents',
    escalate: 'Escalates the disputed claim to a claims adjuster',
  },
  accepts: async (proposal, call: ToolCallContext<Claim>) => {
    const outcomes = await call.trial(nextEstimatePatch(call.case, proposal.adjustedAmountCents))
    const r01 = outcomes.find((outcome) => outcome.ruleId === 'R01')
    if (r01 && r01.status !== 'PASS') {
      return {
        ok: false,
        reason: `Proposed amount ${proposal.adjustedAmountCents} fails policy eligibility rule R01 (${r01.status})`,
      }
    }
    return {
      ok: true,
      details: {
        ruleR01: r01?.status ?? 'UNKNOWN',
        adjustedAmountCents: proposal.adjustedAmountCents,
      },
    }
  },
  deciderRole: 'claimsAdjuster',
  revisionOf: (claim: Claim, proposal) => nextEstimatePatch(claim, proposal.adjustedAmountCents),
  scripted: (results) =>
    results.some((result) => result.tool === 'read-claim-evidence')
      ? {
          call: investigationResultToolId,
          args: {
            decision: 'escalate',
            rationale: 'Escalated to claims adjuster after reviewing claim evidence.',
          },
        }
      : { call: 'read-claim-evidence', args: { includeDamageItems: true } },
})
