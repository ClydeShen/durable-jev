import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { BusinessCase } from '@durable-jev/contracts'
import {
  type CaseIncidentScene,
  type CaseRevisionScene,
  caseDirectoryOf,
  type DomainDefinition,
} from '@durable-jev/domain-contract'
import type { ScriptedJudgement } from '@durable-jev/model-providers'

/** One case file of a domain, read through the domain's `cases.read`. */
export interface CatalogCase {
  caseId: string
  data: BusinessCase
  story: string
  scriptedJudgements: ScriptedJudgement[]
  revisions: CaseRevisionScene[]
  incidents: CaseIncidentScene[]
}

export type CaseCatalog = ReadonlyMap<string, CatalogCase>

/** The case files of a domain, by case id. A file that does not read fails with its path. */
export function loadCaseCatalog(domain: DomainDefinition): CaseCatalog {
  const directory = join(domain.materialsDirectory, caseDirectoryOf(domain.cases))
  const names = readdirSync(directory)
    .filter((name) => name.endsWith('.json'))
    .sort()
  return new Map(
    names.map((name) => {
      try {
        const content = domain.cases.read(JSON.parse(readFileSync(join(directory, name), 'utf8')))
        const data = domain.caseSchema.parse(content.data) as BusinessCase
        const entry: CatalogCase = {
          caseId: data.caseId,
          data,
          story: content.story ?? '',
          scriptedJudgements: (content.scriptedJudgements ?? []) as ScriptedJudgement[],
          revisions: content.revisions ?? [],
          incidents: content.incidents ?? [],
        }
        return [entry.caseId, entry]
      } catch (error) {
        throw new Error(`case file ${name}: ${error instanceof Error ? error.message : error}`)
      }
    }),
  )
}

/** A case entered in the console carries its sample's id: `LOG-001-N2` is the second from `LOG-001`. */
const enteredSuffix = /-N\d+$/

/** The case file behind a case: its own, or for a case entered in the console, its sample's. */
export function catalogCaseOf(catalog: CaseCatalog, caseId: string): CatalogCase | undefined {
  return catalog.get(caseId.replace(enteredSuffix, ''))
}

/**
 * The recorded answers a scripted judge replays for a case. A case entered in the console may
 * bring in rules its sample never asked, so it falls back on the first general answer (one with no
 * input hash and no state condition) any case recorded for that question.
 */
export function scriptedJudgementsOf(
  catalog: CaseCatalog,
  caseId: string,
): readonly ScriptedJudgement[] {
  const own = catalogCaseOf(catalog, caseId)?.scriptedJudgements ?? []
  if (!enteredSuffix.test(caseId)) return own
  const general = [...catalog.values()].flatMap((entry) =>
    entry.scriptedJudgements.filter(
      (judgement) => judgement.inputHash === undefined && judgement.stateIncludes === undefined,
    ),
  )
  return [...own, ...general]
}

/** The id for the next case entered in the console from the given sample. */
export function newCaseId(sampleId: string, taken: readonly string[]): string {
  let number = 1
  while (taken.includes(`${sampleId}-N${number}`)) number += 1
  return `${sampleId}-N${number}`
}

/** A case entered in the console as a new case: the core's ids, then the domain's own. */
export function enteredCase(
  domain: DomainDefinition,
  entered: BusinessCase,
  caseId: string,
): BusinessCase {
  const identified = { ...entered, caseId, correlationId: `corr-${caseId}` }
  return (
    domain.cases.identify ? domain.cases.identify(identified, caseId) : identified
  ) as BusinessCase
}
