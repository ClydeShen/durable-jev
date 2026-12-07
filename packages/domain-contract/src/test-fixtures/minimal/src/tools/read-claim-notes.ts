import { defineTool } from '../../../../index.js'

/** Reads the notes of the current claim; the notes are the tool's own data. */
export const readClaimNotes = defineTool({
  id: 'read-claim-notes',
  description: 'Reads the notes of the current claim. Returns an empty list when there are none.',
  mode: 'read',
  parameters: { type: 'object', properties: {}, additionalProperties: false },
  create: () => (_args: Record<string, never>, scope: { caseId: string }) => ({
    caseId: scope.caseId,
    notes: [],
  }),
})
