import { fileURLToPath } from 'node:url'
import { z } from 'zod'
import { defineDomain } from '../../../index.js'
import { ledgerLookup } from './evaluators/ledger-lookup.js'
import { readClaimNotes } from './tools/read-claim-notes.js'

const claimSchema = z.object({ caseId: z.string().min(1), amountCents: z.number().int() })

export default defineDomain({
  id: 'minimal',
  version: '0.0.0',
  name: 'Minimal',
  description: 'The smallest valid domain, used to test the contract',
  materialsDirectory: fileURLToPath(new URL('../materials', import.meta.url)),
  vocabulary: {
    rootScope: 'claim',
    scopes: ['claim'],
    roles: ['reviewer'],
    invalidationTriggers: ['amount'],
  },
  caseSchema: claimSchema,
  cases: {
    idPrefix: 'CLM',
    read: (file) => {
      const { claim, scriptedJudgements } = z
        .object({ claim: claimSchema, scriptedJudgements: z.array(z.unknown()) })
        .parse(file)
      return { data: claim, scriptedJudgements }
    },
  },
  factsOf: (claim) => ({
    entityVersions: { amount: 1 },
    root: { scope: { kind: 'claim' }, facts: { ...claim } },
    collections: {},
    context: { claim },
  }),
  agents: [
    {
      id: 'intake',
      name: 'Intake',
      description: 'Takes the claim and records it',
      responsibilities: ['Checks the amount', 'Looks the claim up in the ledger'],
      tools: ['read-claim-notes'],
    },
    {
      id: 'review',
      name: 'Review',
      description: 'Has a reviewer approve the claim',
      responsibilities: ['Raises the approval for the reviewer'],
    },
  ],
  evaluators: [ledgerLookup],
  tools: [readClaimNotes],
  presentation: {
    caseName: { singular: 'claim', plural: 'claims' },
    fieldLabels: { amountCents: 'Amount (cents)' },
    summaryFields: ['amountCents'],
  },
})
