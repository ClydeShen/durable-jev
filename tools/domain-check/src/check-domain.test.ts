import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { afterAll, describe, expect, it } from 'vitest'
import { checkDomain, type DomainLoader, formatReport, loadBuiltDomain } from './check-domain.js'

const fixtureDirectory = fileURLToPath(
  new URL('../../../packages/domain-contract/src/test-fixtures/minimal', import.meta.url),
)
const judgementDirectory = fileURLToPath(
  new URL('../../../eval/runner/src/judgement', import.meta.url),
)
const scratch: string[] = []

const loadJudgement: DomainLoader = async () => {
  const loaded = await import(pathToFileURL(join(judgementDirectory, 'domain.ts')).href)
  return loaded.default
}

/** Loads the fixture from source and points its materials at the folder next to `directory`. */
const loadFixture: DomainLoader = async (directory) => {
  const loaded = await import(pathToFileURL(join(fixtureDirectory, 'src/index.ts')).href)
  return { ...loaded.default, materialsDirectory: join(directory, 'materials') }
}

/** A copy of the fixture in a temporary folder named `minimal`, one change applied by `change`. */
function variant(change: (directory: string) => void): string {
  const parent = mkdtempSync(join(tmpdir(), 'domain-check-'))
  scratch.push(parent)
  const directory = join(parent, 'minimal')
  cpSync(fixtureDirectory, directory, { recursive: true })
  change(directory)
  return directory
}

afterAll(() => {
  for (const directory of scratch) rmSync(directory, { recursive: true, force: true })
})

describe('checkDomain', () => {
  it('accepts the minimal fixture and runs its case', async () => {
    const report = await checkDomain(fixtureDirectory, loadFixture)
    expect(report.ok).toBe(true)
    expect(report.issues).toEqual([])
    expect(report.cases).toHaveLength(1)
    expect(report.cases[0]).toMatchObject({ file: 'cases/CLM-001.json', failed: false })
    expect(formatReport(report)).toBe(
      [
        `domain minimal in ${fixtureDirectory}`,
        'CASE cases/CLM-001.json ok PASS=1 FAIL=1 BLOCKED_DEPENDENCY=1',
        'exit code 0',
      ].join('\n'),
    )
  })

  it('reports an unknown rule owner with the valid agents and skips the cases', async () => {
    const directory = variant((root) => {
      const path = join(root, 'materials/rules.json')
      writeFileSync(
        path,
        readFileSync(path, 'utf8').replace('"owner": "review"', '"owner": "ghost"'),
      )
    })
    const report = await checkDomain(directory, loadFixture)
    expect(report.ok).toBe(false)
    expect(formatReport(report).split('\n')).toEqual([
      `domain minimal in ${directory}`,
      expect.stringMatching(
        /^ISSUE RuleDefinition rulePack\.rules\[R03\] rule R03 \S+: .*\(valid: intake, review\)$/,
      ),
      'CASES not run: the domain is invalid',
      'exit code 1',
    ])
  })

  it('reports a package name that does not match the id', async () => {
    const directory = variant((root) => {
      const path = join(root, 'package.json')
      writeFileSync(path, readFileSync(path, 'utf8').replace('domain-minimal', 'domain-other'))
    })
    const report = await checkDomain(directory, loadFixture)
    expect(formatReport(report).split('\n')).toEqual([
      `domain minimal in ${directory}`,
      'ISSUE DomainDefinition package.json PACKAGE_NAME_MISMATCH: package name @durable-jev/domain-other must be @durable-jev/domain-minimal (valid: @durable-jev/domain-minimal)',
      'CASES not run: the domain is invalid',
      'exit code 1',
    ])
  })

  it('fails a case whose evaluator throws', async () => {
    const directory = variant(() => undefined)
    const loader: DomainLoader = async (folder) => {
      const definition = await loadFixture(folder)
      const [ledger] = definition.evaluators
      if (!ledger) throw new Error('fixture has no evaluator')
      return {
        ...definition,
        evaluators: [
          {
            ...ledger,
            create: () => () => {
              throw new Error('ledger is down')
            },
          },
        ],
      }
    }
    const report = await checkDomain(directory, loader)
    expect(report.ok).toBe(false)
    expect(report.cases[0]?.failed).toBe(true)
    expect(report.cases[0]?.counts.ERROR).toBe(1)
    expect(formatReport(report)).toContain('CASE cases/CLM-001.json FAILED ')
  })

  it('reports a domain whose entry cannot be loaded', async () => {
    const report = await checkDomain(join(fixtureDirectory, 'missing'), loadBuiltDomain)
    expect(report.ok).toBe(false)
    expect(report.loadError).toBeDefined()
    expect(formatReport(report)).toMatch(/^domain \(not loaded\) in .*\nLOAD .*\nexit code 1$/)
  })
})

describe('checkDomain with an open judgement', () => {
  it('accepts the synthetic judgement domain and runs each of its cases', async () => {
    const report = await checkDomain(judgementDirectory, loadJudgement)
    expect(report.issues).toEqual([])
    expect(formatReport(report).split('\n')).toEqual([
      `domain judgement in ${judgementDirectory}`,
      'CASE cases/JDG-001.json ok PASS=2',
      'CASE cases/JDG-002.json ok WAITING_HUMAN=2',
      'CASE cases/JDG-003.json ok WAITING_HUMAN=2',
      'exit code 0',
    ])
  })

  it.each([
    ['a status that is not allowed', '"status": "PASS"', '"status": "MAYBE"'],
    [
      'a citation to evidence the question was not given',
      '"evidence": "note"',
      '"evidence": "other"',
    ],
  ])('fails a case whose scripted answer has %s', async (_name, from, to) => {
    const parent = mkdtempSync(join(tmpdir(), 'domain-check-'))
    scratch.push(parent)
    const materials = join(parent, 'materials')
    cpSync(join(judgementDirectory, 'materials'), materials, { recursive: true })
    const file = join(materials, 'cases/JDG-001.json')
    writeFileSync(file, readFileSync(file, 'utf8').replace(from, to))
    const loader: DomainLoader = async (folder) => ({
      ...(await loadJudgement(folder)),
      materialsDirectory: materials,
    })
    const report = await checkDomain(judgementDirectory, loader)
    expect(report.ok).toBe(false)
    expect(report.cases[0]).toMatchObject({ file: 'cases/JDG-001.json', failed: true })
    expect(report.cases[0]?.counts.ERROR).toBe(2)
    expect(formatReport(report).split('\n')).toContain('CASE cases/JDG-001.json FAILED ERROR=2')
  })
})
