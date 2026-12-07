import type { Shipment } from '@durable-jev/contracts'
import { defineTool, type ToolCallContext } from '@durable-jev/domain-contract'
import { z } from 'zod'
import { documentFingerprint } from './evidence-fingerprint.js'

export const readCaseEvidence = defineTool({
  id: 'read-case-evidence',
  description:
    'Reads the documents of the case revision under investigation, each with a citation fingerprint. Use it before submit-evidence-draft; it takes no arguments, and the case is fixed by the investigation.',
  mode: 'read',
  input: z.strictObject({}),
  output: z.union([
    z.object({
      caseRevision: z.number(),
      documents: z.array(
        z.looseObject({ documentId: z.string(), version: z.number(), fingerprint: z.string() }),
      ),
    }),
    z.object({ error: z.literal('CASE_NOT_CURRENT') }),
  ]),
  examples: [{}],
  activity: 'The helper reads the case documents',
  create: () => (_input, call: ToolCallContext<Shipment>) => {
    const shipment = call.case
    if (shipment.caseRevision !== call.investigation.caseRevision) {
      return { error: 'CASE_NOT_CURRENT' as const }
    }
    return {
      caseRevision: shipment.caseRevision,
      documents: shipment.documents.map((document) => ({
        ...document,
        fingerprint: documentFingerprint(document),
      })),
    }
  },
})
