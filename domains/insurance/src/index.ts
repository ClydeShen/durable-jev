import { fileURLToPath } from 'node:url'
import { defineDomain } from '@durable-jev/domain-contract'
import { z } from 'zod'
import { claimSchema } from './claim.js'
import { policyCoverageCheck } from './evaluators/policy-coverage-check.js'
import { reviewDisputedClaim } from './investigations/review-disputed-claim.js'
import { insurancePresentation } from './presentation.js'
import { draftSettlementNote } from './tools/draft-settlement-note.js'
import { readClaimEvidence } from './tools/read-claim-evidence.js'

const caseFileSchema = z.object({
  claim: claimSchema,
  scriptedJudgements: z.array(z.unknown()).optional(),
  story: z.string().optional(),
})

export default defineDomain({
  id: 'insurance',
  version: '0.1.0',
  name: 'Motor insurance',
  description: 'Assesses and settles motor insurance claims',
  materialsDirectory: fileURLToPath(new URL('../materials', import.meta.url)),
  vocabulary: {
    rootScope: 'claim',
    scopes: ['claim', 'damageItem'],
    roles: ['claimsAdjuster', 'seniorUnderwriter'],
    invalidationTriggers: ['policy', 'incident', 'estimate'],
  },
  caseSchema: claimSchema,
  cases: {
    idPrefix: 'CLM',
    read: (file) => {
      const parsed = caseFileSchema.parse(file)
      return {
        data: parsed.claim,
        ...(parsed.scriptedJudgements ? { scriptedJudgements: parsed.scriptedJudgements } : {}),
        ...(parsed.story ? { story: parsed.story } : {}),
      }
    },
    identify: (entered, caseId) => ({
      ...entered,
      caseId,
    }),
  },
  factsOf: (claim) => ({
    entityVersions: { ...claim.entityVersions },
    root: { scope: { kind: 'claim' }, facts: { ...claim } },
    collections: {
      damageItem: claim.damageItems.map((item) => ({
        scope: { kind: 'damageItem', itemId: item.itemId },
        facts: { ...item },
        context: { item },
      })),
    },
    context: { claim },
  }),
  agents: [
    {
      id: 'intake',
      name: 'Claims Intake',
      description: 'Validates policy status, deductible coverage, and claim history at submission',
      responsibilities: [
        'Checks active policy and deductible eligibility',
        'Verifies policy coverage records and prior claim history',
      ],
      tools: ['read-claim-evidence'],
    },
    {
      id: 'assessment',
      name: 'Loss Assessment',
      description: 'Assesses damage estimates and narrative consistency for motor claims',
      responsibilities: [
        'Validates repair item estimates against wear exclusions',
        'Evaluates incident and repair narrative consistency via LLM judgement',
        'Investigates disputed repair amounts',
      ],
      tools: ['read-claim-evidence', 'draft-settlement-note'],
    },
    {
      id: 'settlement',
      name: 'Settlement Desk',
      description: 'Combines assessment findings and manages human adjuster sign-off',
      responsibilities: [
        'Combines all eligibility and assessment rule results',
        'Raises final settlement approval for claims adjusters',
      ],
    },
  ],
  evaluators: [policyCoverageCheck],
  tools: [readClaimEvidence, draftSettlementNote],
  investigations: [reviewDisputedClaim],
  completion: { gateRule: 'R06', role: 'claimsAdjuster' },
  presentation: insurancePresentation,
})
