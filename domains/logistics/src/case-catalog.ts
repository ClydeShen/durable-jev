import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { type CaseFile, loadCaseFile } from './case-file.js'

/** Every case file of a folder, by case id, with the scripted events the replay runs. */
export function loadCaseCatalog(casesDirectory: string): ReadonlyMap<string, CaseFile> {
  const files = readdirSync(casesDirectory)
    .filter((name) => name.endsWith('.json'))
    .sort()
  return new Map(
    files.map((name) => {
      const caseFile = loadCaseFile(join(casesDirectory, name))
      return [caseFile.order.caseId, caseFile]
    }),
  )
}
