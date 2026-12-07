import { canonicalJson, type Shipment } from '@durable-jev/contracts'
import { type DraftToolCallContext, defineTool } from '@durable-jev/domain-contract'
import { z } from 'zod'
import { documentFingerprint } from './evidence-fingerprint.js'

const citationSchema = z.strictObject({
  documentId: z.string().min(1),
  version: z.number().int().min(1),
  fingerprint: z.string().regex(/^[a-f0-9]{64}$/),
})

const inputSchema = z.strictObject({
  summary: z.string().min(1).meta({ description: 'What the documents show, for a reviewer' }),
  unresolved: z
    .array(z.string().min(1))
    .meta({ description: 'Questions the documents leave open, one per entry' }),
  citations: z
    .array(citationSchema)
    .min(1)
    .refine(
      (citations) =>
        new Set(citations.map((citation) => canonicalJson(citation))).size === citations.length,
      'citations must be unique',
    )
    .meta({
      description: 'The documents the summary rests on, as read-case-evidence returned them',
    }),
})

export const submitEvidenceDraft = defineTool({
  id: 'submit-evidence-draft',
  description:
    'Records one investigation draft for human review, citing documents read with read-case-evidence. Use it once; it does not approve or release the shipment, and repeating the same draft stores one.',
  mode: 'draft',
  input: inputSchema,
  output: z.object({
    recorded: z.boolean(),
    error: z.enum(['CASE_NOT_CURRENT', 'CITATION_NOT_CURRENT']).optional(),
    status: z.enum(['applied', 'duplicate']).optional(),
    result: z.object({ reviewStatus: z.string() }).optional(),
  }),
  examples: [
    {
      summary: 'The packing list and the safety data sheet disagree on the handling class.',
      unresolved: ['Confirm the handling class with the shipper'],
      citations: [{ documentId: 'DOC-1', version: 1, fingerprint: 'a'.repeat(64) }],
    },
  ],
  activity: 'The helper records an evidence draft for review',
  create:
    ({ db, durable }) =>
    (input, call: DraftToolCallContext<Shipment>) =>
      db.transaction(() => {
        const shipment = call.case
        if (shipment.caseRevision !== call.investigation.caseRevision) {
          return { recorded: false, error: 'CASE_NOT_CURRENT' as const }
        }
        const valid = input.citations.every((citation) => {
          const matches = shipment.documents.filter((doc) => doc.documentId === citation.documentId)
          const document = matches.length === 1 ? matches[0] : undefined
          return (
            document?.version === citation.version &&
            documentFingerprint(document) === citation.fingerprint
          )
        })
        if (!valid) return { recorded: false, error: 'CITATION_NOT_CURRENT' as const }
        const draft = {
          summary: input.summary,
          unresolved: input.unresolved,
          citations: input.citations,
        }
        const scope = {
          caseId: shipment.caseId,
          caseRevision: call.investigation.caseRevision,
          investigationId: call.investigation.id,
        }
        const result = durable.once(
          {
            operationId: canonicalJson(['evidence-draft', scope]),
            kind: 'evidence-draft',
            request: draft,
          },
          () => {
            call.record('investigation.evidence_draft', {
              ...draft,
              ...scope,
              reviewStatus: 'draft',
            })
            return { reviewStatus: 'draft' }
          },
        )
        return { recorded: result.status === 'applied', ...result }
      })(),
})
