import type { CaseFileContent } from '@durable-jev/domain-contract'
import { parseCaseFile } from './case-file.js'
import type { Order } from './order.js'

/** What a scripted change touches: the entities whose version it raises, and documents. */
function changedEntities(patch: Record<string, unknown>): string[] {
  const entities = Object.keys((patch.entityVersions as Record<string, unknown>) ?? {})
  return 'documents' in patch ? [...entities, 'documents'] : entities
}

/** Reads a case file of the materials as the domain contract describes a case. */
export function readCase(file: unknown): CaseFileContent<Order> {
  const caseFile = parseCaseFile(file)
  return {
    data: caseFile.order,
    scriptedJudgements: caseFile.scriptedJudgements,
    story: caseFile.story,
    revisions: caseFile.events.flatMap((event) =>
      event.kind === 'revise'
        ? [
            {
              label: event.label,
              situation: event.situation,
              outcome: event.outcome,
              patch: event.patch,
              changes: changedEntities(event.patch),
            },
          ]
        : [],
    ),
    incidents: caseFile.events.flatMap((event) =>
      event.kind === 'incident'
        ? [
            {
              label: event.label,
              situation: event.situation,
              outcome: event.outcome,
              incident: event.incident,
            },
          ]
        : [],
    ),
  }
}
