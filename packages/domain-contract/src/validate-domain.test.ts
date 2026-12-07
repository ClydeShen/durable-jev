import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterAll, describe, expect, it } from 'vitest'
import type { DomainDefinition } from './define-domain.js'
import type { DomainIssue } from './domain-issue.js'
import minimal from './test-fixtures/minimal/src/index.js'
import { validateDomain } from './validate-domain.js'

const fixtureDirectory = fileURLToPath(new URL('./test-fixtures/minimal', import.meta.url))
const scratch: string[] = []

/** A copy of the fixture domain in a folder of the given name, so a test can change its files. */
function copyOfFixture(folderName = 'minimal'): string {
  const parent = mkdtempSync(join(tmpdir(), 'domain-contract-'))
  scratch.push(parent)
  const directory = join(parent, folderName)
  cpSync(fixtureDirectory, directory, { recursive: true })
  return directory
}

function editJson(path: string, edit: (document: Record<string, unknown>) => void): void {
  const document = JSON.parse(readFileSync(path, 'utf8')) as Record<string, unknown>
  edit(document)
  writeFileSync(path, JSON.stringify(document, null, 2))
}

/** The minimal domain with its materials copied, so a test can change the rule pack or cases. */
function withMaterials(change: (materialsDirectory: string) => void): DomainDefinition {
  const materialsDirectory = join(copyOfFixture(), 'materials')
  change(materialsDirectory)
  return { ...minimal, materialsDirectory }
}

function editRules(
  edit: (rules: Record<string, unknown>[], document: Record<string, unknown>) => void,
): DomainDefinition {
  return withMaterials((directory) =>
    editJson(join(directory, 'rules.json'), (document) =>
      edit(document.rules as Record<string, unknown>[], document),
    ),
  )
}

const issuesOf = (definition: DomainDefinition, domainDirectory?: string): DomainIssue[] =>
  validateDomain(definition, domainDirectory ? { domainDirectory } : {}).issues

afterAll(() => {
  for (const directory of scratch) rmSync(directory, { recursive: true, force: true })
})

describe('validateDomain on the minimal domain', () => {
  it('accepts it, with its folder, package and files', () => {
    expect(validateDomain(minimal, { domainDirectory: fixtureDirectory })).toEqual({
      valid: true,
      issues: [],
    })
  })
})

describe('validateDomain on seeded unknown references', () => {
  it('reports a code rule whose evaluator id is not declared, with the declared ids', () => {
    const renamed = { ...minimal, evaluators: [{ ...minimal.evaluators[0], id: 'ledger-search' }] }
    expect(issuesOf(renamed as DomainDefinition)).toEqual([
      {
        code: 'UNKNOWN_EVALUATOR',
        contractType: 'RuleDefinition',
        path: 'rulePack.rules[R02]',
        ruleId: 'R02',
        message: 'no code evaluator registered as ledger-lookup',
        validValues: ['ledger-search'],
      },
    ])
  })

  it('accepts a code rule whose ref is an alias of a declared evaluator', () => {
    const aliased = {
      ...minimal,
      evaluators: [{ ...minimal.evaluators[0], materialRefs: ['ledger-lookup-v1'] }],
    }
    const changed = withMaterials((directory) =>
      editJson(join(directory, 'rules.json'), (document) => {
        const rules = document.rules as { evaluation?: { ref: string } }[]
        for (const rule of rules)
          if (rule.evaluation?.ref === 'ledger-lookup') rule.evaluation.ref = 'ledger-lookup-v1'
      }),
    )
    expect(
      issuesOf({ ...aliased, materialsDirectory: changed.materialsDirectory } as DomainDefinition),
    ).toEqual([])
  })

  it('lists ids and aliases as valid values for an unknown ref', () => {
    const aliased = {
      ...minimal,
      evaluators: [{ ...minimal.evaluators[0], id: 'ledger-search', materialRefs: ['R29'] }],
    }
    expect(issuesOf(aliased as DomainDefinition)).toEqual([
      expect.objectContaining({ code: 'UNKNOWN_EVALUATOR', validValues: ['ledger-search', 'R29'] }),
    ])
  })

  it('reports an alias that collides with another evaluator id', () => {
    const other = { ...minimal.evaluators[0], id: 'audit-trail', materialRefs: ['ledger-lookup'] }
    const changed = { ...minimal, evaluators: [minimal.evaluators[0], other] }
    expect(issuesOf(changed as DomainDefinition)).toEqual([
      {
        code: 'DUPLICATE_ID',
        contractType: 'EvaluatorDefinition',
        path: 'evaluators[1].materialRefs',
        message:
          'alias ledger-lookup of evaluator audit-trail is already an id or alias of evaluator ledger-lookup',
      },
    ])
  })

  it('reports an alias shared by two evaluators', () => {
    const first = { ...minimal.evaluators[0], materialRefs: ['R29'] }
    const second = { ...minimal.evaluators[0], id: 'audit-trail', materialRefs: ['R29'] }
    expect(issuesOf({ ...minimal, evaluators: [first, second] } as DomainDefinition)).toEqual([
      expect.objectContaining({ code: 'DUPLICATE_ID', path: 'evaluators[1].materialRefs' }),
    ])
  })

  it('reports an agent that uses a tool nobody declared', () => {
    const [intake, review] = minimal.agents
    const changed = { ...minimal, agents: [{ ...intake, tools: ['read-claim-note'] }, review] }
    expect(issuesOf(changed as DomainDefinition)).toEqual([
      {
        code: 'UNKNOWN_REFERENCE',
        contractType: 'AgentDeclaration',
        path: 'agents[0].tools[0]',
        message: 'agent intake uses tool read-claim-note, which is not a declared tool',
        validValues: ['read-claim-notes'],
      },
    ])
  })

  it('reports an evaluator owned by an undeclared agent', () => {
    const changed = { ...minimal, evaluators: [{ ...minimal.evaluators[0], owner: 'billing' }] }
    expect(issuesOf(changed as DomainDefinition)).toEqual([
      {
        code: 'UNKNOWN_REFERENCE',
        contractType: 'EvaluatorDefinition',
        path: 'evaluators[0].owner',
        message: 'evaluator ledger-lookup is owned by billing, which is not a declared agent',
        validValues: ['intake', 'review'],
      },
    ])
  })

  it('reports a rule that depends on an unknown rule', () => {
    const changed = editRules((rules) => {
      rules[1] = { ...rules[1], dependsOn: ['R99'] }
    })
    expect(issuesOf(changed)).toEqual([
      {
        code: 'MISSING_REFERENCE',
        contractType: 'RuleDefinition',
        path: 'rulePack.rules[R02]',
        ruleId: 'R02',
        message: 'depends on unknown rule R99',
      },
    ])
  })

  it('reports a role outside the vocabulary, with the roles', () => {
    const changed = {
      ...minimal,
      vocabulary: { ...minimal.vocabulary, roles: ['auditor'] },
    } as DomainDefinition
    expect(issuesOf(changed)).toEqual([
      {
        code: 'DOMAIN',
        contractType: 'RuleDefinition',
        path: 'rulePack.rules[R03]',
        ruleId: 'R03',
        message: 'unknown role: reviewer',
        validValues: ['auditor'],
      },
    ])
  })

  it('reports a summary field without a label', () => {
    const changed = {
      ...minimal,
      presentation: { ...minimal.presentation, summaryFields: ['amountCents', 'status'] },
    } as DomainDefinition
    expect(issuesOf(changed)).toEqual([
      {
        code: 'UNKNOWN_SUMMARY_FIELD',
        contractType: 'DomainPresentation',
        path: 'presentation.summaryFields[1]',
        message: 'summary field status has no entry in fieldLabels',
        validValues: ['amountCents'],
      },
    ])
  })
})

describe('validateDomain on seeded wrong types', () => {
  it('reports a case file that fails the case schema, with its path', () => {
    const changed = withMaterials((directory) =>
      editJson(join(directory, 'cases', 'CLM-001.json'), (document) => {
        document.claim = { caseId: 'CLM-001', amountCents: 'twelve' }
      }),
    )
    expect(issuesOf(changed)).toEqual([
      {
        code: 'CASE_FILE_INVALID',
        contractType: 'CaseFile',
        path: 'cases/CLM-001.json',
        message:
          'cases/CLM-001.json: claim.amountCents: Invalid input: expected number, received string',
      },
    ])
  })

  it('reports a case that parses through cases.read but not the case schema', () => {
    const strict = {
      parse: () => {
        throw new Error('amount above the limit')
      },
    }
    expect(issuesOf({ ...minimal, caseSchema: strict })).toEqual([
      {
        code: 'CASE_FILE_INVALID',
        contractType: 'CaseFile',
        path: 'cases/CLM-001.json',
        message: 'cases/CLM-001.json: amount above the limit',
      },
    ])
  })

  it('reports a rule field of the wrong type', () => {
    const changed = editRules((rules) => {
      rules[0] = { ...rules[0], unknownPolicy: 5 }
    })
    expect(issuesOf(changed)).toEqual([
      {
        code: 'SCHEMA',
        contractType: 'RuleDefinition',
        path: 'rulePack',
        message: 'rules.0.unknownPolicy: Invalid option: expected one of "block"|"escalateToHuman"',
      },
    ])
  })
})

describe('validateDomain on seeded duplicate ids', () => {
  it('reports a duplicate evaluator id', () => {
    const changed = { ...minimal, evaluators: [...minimal.evaluators, ...minimal.evaluators] }
    expect(issuesOf(changed as DomainDefinition)).toEqual([
      {
        code: 'DUPLICATE_ID',
        contractType: 'EvaluatorDefinition',
        path: 'evaluators[1].id',
        message: 'EvaluatorDefinition id ledger-lookup is already used by evaluators[0]',
      },
    ])
  })

  it('reports a duplicate tool id', () => {
    const changed = { ...minimal, tools: [...minimal.tools, ...minimal.tools] }
    expect(issuesOf(changed as DomainDefinition)).toEqual([
      {
        code: 'DUPLICATE_ID',
        contractType: 'ToolDefinition',
        path: 'tools[1].id',
        message: 'ToolDefinition id read-claim-notes is already used by tools[0]',
      },
    ])
  })

  it('reports a duplicate agent id', () => {
    const changed = { ...minimal, agents: [...minimal.agents, ...minimal.agents.slice(1)] }
    expect(issuesOf(changed as DomainDefinition)).toEqual([
      {
        code: 'DUPLICATE_ID',
        contractType: 'AgentDeclaration',
        path: 'agents[2].id',
        message: 'AgentDeclaration id review is already used by agents[1]',
      },
    ])
  })

  it('reports a duplicate rule id', () => {
    const changed = editRules((rules) => {
      rules.push(rules[2] as Record<string, unknown>)
    })
    expect(issuesOf(changed)).toEqual([
      {
        code: 'DUPLICATE_RULE',
        contractType: 'RuleDefinition',
        path: 'rulePack.rules[R03]',
        ruleId: 'R03',
        message: 'rule is defined twice',
      },
    ])
  })
})

describe('validateDomain on seeded naming violations', () => {
  it('reports a domain id that is not kebab-case, with its folder and package', () => {
    const changed = { ...minimal, id: 'Minimal_Domain' }
    expect(issuesOf(changed, fixtureDirectory)).toEqual([
      {
        code: 'NAME_NOT_KEBAB_CASE',
        contractType: 'DomainDefinition',
        path: 'id',
        message:
          'DomainDefinition id Minimal_Domain must be kebab-case (lowercase words joined by hyphens)',
      },
      {
        code: 'FOLDER_NAME_MISMATCH',
        contractType: 'DomainDefinition',
        path: 'id',
        message: 'domain id Minimal_Domain must equal its folder name minimal',
        validValues: ['minimal'],
      },
      {
        code: 'PACKAGE_NAME_MISMATCH',
        contractType: 'DomainDefinition',
        path: 'package.json',
        message:
          'package name @durable-jev/domain-minimal must be @durable-jev/domain-Minimal_Domain',
        validValues: ['@durable-jev/domain-Minimal_Domain'],
      },
    ])
  })

  it('reports an evaluator id that is not kebab-case', () => {
    const changed = { ...minimal, evaluators: [{ ...minimal.evaluators[0], id: 'LedgerLookup' }] }
    expect(issuesOf(changed as DomainDefinition)).toEqual([
      {
        code: 'NAME_NOT_KEBAB_CASE',
        contractType: 'EvaluatorDefinition',
        path: 'evaluators[0].id',
        message:
          'EvaluatorDefinition id LedgerLookup must be kebab-case (lowercase words joined by hyphens)',
      },
      {
        code: 'UNKNOWN_EVALUATOR',
        contractType: 'RuleDefinition',
        path: 'rulePack.rules[R02]',
        ruleId: 'R02',
        message: 'no code evaluator registered as ledger-lookup',
        validValues: ['LedgerLookup'],
      },
    ])
  })

  it('reports a folder whose name is not the domain id', () => {
    const directory = copyOfFixture('renamed')
    expect(issuesOf(minimal, directory)).toEqual([
      {
        code: 'FOLDER_NAME_MISMATCH',
        contractType: 'DomainDefinition',
        path: 'id',
        message: 'domain id minimal must equal its folder name renamed',
        validValues: ['renamed'],
      },
    ])
  })

  it('reports a package whose name is not the domain package name', () => {
    const directory = copyOfFixture()
    editJson(join(directory, 'package.json'), (manifest) => {
      manifest.name = '@durable-jev/minimal'
    })
    expect(issuesOf(minimal, directory)).toEqual([
      {
        code: 'PACKAGE_NAME_MISMATCH',
        contractType: 'DomainDefinition',
        path: 'package.json',
        message: 'package name @durable-jev/minimal must be @durable-jev/domain-minimal',
        validValues: ['@durable-jev/domain-minimal'],
      },
    ])
  })

  it('reports an evaluator and a tool without their files', () => {
    const changed = {
      ...minimal,
      evaluators: [...minimal.evaluators, { ...minimal.evaluators[0], id: 'audit-trail' }],
      tools: [...minimal.tools, { ...minimal.tools[0], id: 'draft-claim-note' }],
    }
    expect(issuesOf(changed as DomainDefinition, fixtureDirectory)).toEqual([
      {
        code: 'MISSING_SOURCE_FILE',
        contractType: 'EvaluatorDefinition',
        path: 'src/evaluators/audit-trail.ts',
        message: 'EvaluatorDefinition file src/evaluators/audit-trail.ts does not exist',
      },
      {
        code: 'MISSING_SOURCE_FILE',
        contractType: 'ToolDefinition',
        path: 'src/tools/draft-claim-note.ts',
        message: 'ToolDefinition file src/tools/draft-claim-note.ts does not exist',
      },
    ])
  })

  it('reports a case file that does not follow the id prefix', () => {
    const changed = withMaterials((directory) =>
      writeFileSync(
        join(directory, 'cases', 'claim-2.json'),
        readFileSync(join(directory, 'cases', 'CLM-001.json')),
      ),
    )
    expect(issuesOf(changed)).toEqual([
      {
        code: 'CASE_FILE_NAME',
        contractType: 'CaseFile',
        path: 'cases/claim-2.json',
        message: 'cases/claim-2.json: case files are named CLM-<digits>.json',
      },
    ])
  })
})
