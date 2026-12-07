import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { caseDirectoryOf, type DomainDefinition } from './define-domain.js'
import { type DomainIssue, issueAt } from './domain-issue.js'

function describeError(error: unknown): string {
  const issues = (error as { issues?: { path: PropertyKey[]; message: string }[] }).issues
  if (Array.isArray(issues)) {
    return issues
      .map((issue) => `${issue.path.map(String).join('.') || '(root)'}: ${issue.message}`)
      .join('; ')
  }
  return error instanceof Error ? error.message : String(error)
}

function hasCaseFileName(name: string, idPrefix: string): boolean {
  return name.startsWith(`${idPrefix}-`) && /^\d+\.json$/.test(name.slice(idPrefix.length + 1))
}

function caseFileIssue(definition: DomainDefinition, name: string, path: string): DomainIssue[] {
  const fail = (message: string) => [
    issueAt('CaseFile', path, 'CASE_FILE_INVALID', `${path}: ${message}`),
  ]
  let file: unknown
  try {
    file = JSON.parse(readFileSync(join(definition.materialsDirectory, path), 'utf8'))
  } catch (error) {
    return fail(`cannot read ${name} as JSON: ${describeError(error)}`)
  }
  try {
    const { data } = definition.cases.read(file)
    const parsed = definition.caseSchema.parse(data)
    definition.factsOf(parsed, { materialsDirectory: definition.materialsDirectory })
  } catch (error) {
    return fail(describeError(error))
  }
  return []
}

/**
 * Checks the case files of a domain: each is named `<idPrefix>-<digits>.json`, parses through
 * `cases.read` and `caseSchema`, and yields facts. A missing cases directory is one issue.
 */
export function caseFileIssues(definition: DomainDefinition): DomainIssue[] {
  const directory = caseDirectoryOf(definition.cases)
  let names: string[]
  try {
    names = readdirSync(join(definition.materialsDirectory, directory))
      .filter((name) => name.endsWith('.json'))
      .sort()
  } catch {
    return [
      issueAt(
        'CaseFile',
        'cases.directory',
        'CASE_DIRECTORY_MISSING',
        `no cases directory ${directory} in the materials`,
      ),
    ]
  }
  return names.flatMap((name) => {
    const path = `${directory}/${name}`
    if (!hasCaseFileName(name, definition.cases.idPrefix)) {
      return [
        issueAt(
          'CaseFile',
          path,
          'CASE_FILE_NAME',
          `${path}: case files are named ${definition.cases.idPrefix}-<digits>.json`,
        ),
      ]
    }
    return caseFileIssue(definition, name, path)
  })
}
