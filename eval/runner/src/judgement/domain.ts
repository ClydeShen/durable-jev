import { fileURLToPath } from 'node:url'
import { defineDomain } from '@durable-jev/domain-contract'

interface NoteCase {
  caseId: string
  correlationId: string
  caseRevision: number
  entityVersions: Record<string, number>
  note: string
  reference: string
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function requiredText(source: Record<string, unknown>, key: string): string {
  const value = source[key]
  if (typeof value !== 'string' || value.length === 0) throw new Error(`${key} must be text`)
  return value
}

function entityVersionsOf(value: unknown): Record<string, number> {
  if (!isRecord(value)) throw new Error('entityVersions must be an object')
  return Object.fromEntries(
    Object.entries(value).map(([name, version]) => {
      if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) {
        throw new Error(`entityVersions.${name} must be a positive integer`)
      }
      return [name, version]
    }),
  )
}

function parseNoteCase(input: unknown): NoteCase {
  if (!isRecord(input)) throw new Error('a case must be an object')
  const { caseRevision } = input
  if (typeof caseRevision !== 'number' || !Number.isInteger(caseRevision) || caseRevision < 1) {
    throw new Error('caseRevision must be a positive integer')
  }
  return {
    caseId: requiredText(input, 'caseId'),
    correlationId: requiredText(input, 'correlationId'),
    caseRevision,
    entityVersions: entityVersionsOf(input.entityVersions),
    note: requiredText(input, 'note'),
    reference: requiredText(input, 'reference'),
  }
}

export default defineDomain({
  id: 'judgement',
  version: '0.0.0',
  name: 'Judgement',
  description: 'A synthetic domain with one open question, used to show how judgements wait',
  materialsDirectory: fileURLToPath(new URL('../../src/judgement/materials', import.meta.url)),
  vocabulary: {
    rootScope: 'submission',
    scopes: ['submission'],
    roles: ['reviewer', 'clerk'],
    invalidationTriggers: ['note', 'reference'],
  },
  caseSchema: { parse: parseNoteCase },
  cases: {
    idPrefix: 'JDG',
    read: (file) => {
      if (!isRecord(file) || !Array.isArray(file.scriptedJudgements)) {
        throw new Error('a case file needs a case and its scriptedJudgements')
      }
      return { data: parseNoteCase(file.case), scriptedJudgements: file.scriptedJudgements }
    },
  },
  factsOf: (submission) => ({
    entityVersions: submission.entityVersions,
    root: { scope: { kind: 'submission' }, facts: { caseId: submission.caseId } },
    collections: {},
    context: { note: submission.note, reference: submission.reference },
  }),
  agents: [
    {
      id: 'review',
      name: 'Review',
      description: 'Judges whether a note is acceptable',
      responsibilities: ['Asks the judge about the note', 'Waits for a reviewer when unsure'],
    },
  ],
  evaluators: [],
  tools: [],
  investigations: [],
  completion: { gateRule: 'R02', role: 'clerk' },
  presentation: {
    caseName: { singular: 'note', plural: 'notes' },
    fieldLabels: { note: 'Note' },
    summaryFields: ['note'],
    statusLabels: {
      SUBMITTED: 'Received',
      EVALUATING: 'Being checked',
      ON_HOLD: 'On hold',
      AWAITING_HUMAN: 'Waiting for a reviewer',
      READY: 'Ready to close',
      COMPLETED: 'Closed',
      TECHNICAL_FAILURE: 'Technical failure',
    },
    roleLabels: { reviewer: 'Reviewer', clerk: 'Clerk' },
  },
})
