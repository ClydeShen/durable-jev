import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterAll, describe, expect, it } from 'vitest'
import { z } from 'zod'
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
        validValues: ['read-claim-notes', 'draft-claim-note'],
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

  it('reports a code rule whose owner differs from its evaluator owner', () => {
    const changed = { ...minimal, evaluators: [{ ...minimal.evaluators[0], owner: 'review' }] }
    expect(issuesOf(changed as DomainDefinition)).toEqual([
      {
        code: 'EVALUATOR_OWNER_MISMATCH',
        contractType: 'RuleDefinition',
        path: 'rulePack.rules[R02]',
        ruleId: 'R02',
        message: 'code rule R02 is owned by intake, but evaluator ledger-lookup is owned by review',
        validValues: ['review'],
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
      completion: { gateRule: 'R03', role: 'auditor' },
      investigations: [{ ...minimal.investigations[0], deciderRole: 'auditor' }],
      presentation: { ...minimal.presentation, roleLabels: { auditor: 'Auditor' } },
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

function openJudgementRule(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    ruleId: 'R04',
    version: '1',
    title: 'Damage is covered',
    owner: 'review',
    scope: 'claim',
    dependsOn: ['R01'],
    evaluation: { kind: 'judgement', ref: 'R04' },
    judgement: {
      promptVersion: 'v1',
      judge: 'llm',
      question: { kind: 'open', text: 'Is the damage covered?' },
      state: { amount: 'claim.amountCents' },
      passWhen: { confidenceAtLeast: 0.8 },
      whenUncertain: { requiredRole: 'reviewer', expiresAfterHours: 24 },
      ...overrides,
    },
    unknownPolicy: 'block',
    inputPaths: [],
    parameters: [],
    invalidationTriggers: ['amount'],
  }
}

function withJudgementRule(judgement: Record<string, unknown>, omit: string[] = []) {
  return editRules((rules) => {
    const rule = openJudgementRule(judgement)
    for (const key of omit) delete (rule.judgement as Record<string, unknown>)[key]
    rules.push(rule)
  })
}

describe('validateDomain on seeded invalid judgement rules', () => {
  it('accepts a complete open rule', () => {
    expect(issuesOf(withJudgementRule({}))).toEqual([])
  })

  it('reports an open question named for a judge that cannot answer it, with the judges that can', () => {
    expect(issuesOf(withJudgementRule({ judge: 'jev' }))).toEqual([
      {
        code: 'EVALUATION_SHAPE',
        contractType: 'RuleDefinition',
        path: 'rulePack.rules[R04]',
        ruleId: 'R04',
        message: 'judge jev does not answer open questions',
        validValues: ['scripted', 'llm'],
      },
    ])
  })

  it('reports an open question without whenUncertain', () => {
    expect(issuesOf(withJudgementRule({}, ['whenUncertain']))).toEqual([
      {
        code: 'EVALUATION_SHAPE',
        contractType: 'RuleDefinition',
        path: 'rulePack.rules[R04]',
        ruleId: 'R04',
        message: 'an open question needs whenUncertain',
      },
    ])
  })

  it('reports confidenceAtLeast on a noul question', () => {
    const changed = withJudgementRule(
      { judge: 'jev', question: { kind: 'noul', text: 'Is the damage covered?' } },
      ['whenUncertain'],
    )
    expect(issuesOf(changed)).toEqual([
      {
        code: 'EVALUATION_SHAPE',
        contractType: 'RuleDefinition',
        path: 'rulePack.rules[R04]',
        ruleId: 'R04',
        message: 'passWhen.confidenceAtLeast is only for open questions, not noul',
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
    const changed = { ...minimal, tools: [...minimal.tools, minimal.tools[0]] }
    expect(issuesOf(changed as DomainDefinition)).toEqual([
      {
        code: 'DUPLICATE_ID',
        contractType: 'ToolDefinition',
        path: 'tools[2].id',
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
      tools: [...minimal.tools, { ...minimal.tools[0], id: 'search-ledger' }],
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
        path: 'src/tools/search-ledger.ts',
        message: 'ToolDefinition file src/tools/search-ledger.ts does not exist',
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

const [readTool, draftTool] = minimal.tools
const [investigation] = minimal.investigations

function withTool(change: Record<string, unknown>, index = 0): DomainDefinition {
  const tools = minimal.tools.map((tool, at) => (at === index ? { ...tool, ...change } : tool))
  return { ...minimal, tools } as DomainDefinition
}

describe('validateDomain on seeded invalid tools', () => {
  it('reports a description that is too short', () => {
    expect(issuesOf(withTool({ description: 'Reads notes' }))).toEqual([
      expect.objectContaining({
        code: 'TOOL_DESCRIPTION_LENGTH',
        contractType: 'ToolDefinition',
        path: 'tools[0].description',
        message: expect.stringContaining('read-claim-notes'),
      }),
    ])
  })

  it('reports a description that is too long', () => {
    expect(issuesOf(withTool({ description: 'x'.repeat(401) }, 1))).toEqual([
      expect.objectContaining({ code: 'TOOL_DESCRIPTION_LENGTH', path: 'tools[1].description' }),
    ])
  })

  it('reports an input schema whose root is not an object', () => {
    const issues = issuesOf(withTool({ input: z.string(), examples: ['a'], activity: 'Reads' }))
    expect(issues).toEqual([
      expect.objectContaining({ code: 'TOOL_INPUT_SCHEMA', path: 'tools[0].input' }),
    ])
  })

  it('reports a tool without examples', () => {
    expect(issuesOf(withTool({ examples: [] }))).toEqual([
      expect.objectContaining({ code: 'TOOL_EXAMPLE_MISSING', path: 'tools[0].examples' }),
    ])
  })

  it('reports an example that does not parse, with the field path', () => {
    expect(issuesOf(withTool({ examples: [{ limit: 5 }, { limit: 'many' }] }))).toEqual([
      expect.objectContaining({
        code: 'TOOL_EXAMPLE_INVALID',
        path: 'tools[0].examples[1].limit',
        message: expect.stringContaining('example 1 of tool read-claim-notes'),
      }),
    ])
  })

  it('reports an activity placeholder that is not an input field, with the fields', () => {
    expect(issuesOf(withTool({ activity: 'Reads {count} notes' }))).toEqual([
      {
        code: 'UNKNOWN_ACTIVITY_FIELD',
        contractType: 'ToolDefinition',
        path: 'tools[0].activity',
        message:
          'activity of tool read-claim-notes uses {count}, which is not a top-level input field',
        validValues: ['limit'],
      },
    ])
  })

  it('reports an empty activity', () => {
    expect(issuesOf(withTool({ activity: ' ' }))).toEqual([
      expect.objectContaining({ code: 'TOOL_ACTIVITY_EMPTY', path: 'tools[0].activity' }),
    ])
  })

  it('keeps the draft tool valid beside an invalid read tool', () => {
    expect(draftTool?.mode).toBe('draft')
    expect(readTool?.mode).toBe('read')
  })
})

function withInvestigation(change: Record<string, unknown>): DomainDefinition {
  return { ...minimal, investigations: [{ ...investigation, ...change }] } as DomainDefinition
}

describe('validateDomain on seeded invalid investigations', () => {
  it('reports an owner that is not a declared agent', () => {
    expect(issuesOf(withInvestigation({ owner: 'billing' }))).toEqual([
      {
        code: 'UNKNOWN_REFERENCE',
        contractType: 'InvestigationDefinition',
        path: 'investigations[0].owner',
        message: 'investigation review-claim is owned by billing, which is not a declared agent',
        validValues: ['intake', 'review'],
      },
    ])
  })

  it('reports a tool that is not declared', () => {
    expect(issuesOf(withInvestigation({ tools: ['read-claim-notes', 'search'] }))).toEqual([
      expect.objectContaining({
        code: 'UNKNOWN_REFERENCE',
        path: 'investigations[0].tools[1]',
        validValues: ['read-claim-notes', 'draft-claim-note'],
      }),
    ])
  })

  it('reports a decider role that is not declared', () => {
    expect(issuesOf(withInvestigation({ deciderRole: 'auditor' }))).toEqual([
      expect.objectContaining({
        path: 'investigations[0].deciderRole',
        validValues: ['reviewer'],
      }),
    ])
  })

  it('reports a duplicate and a non-kebab-case id', () => {
    const changed = { ...minimal, investigations: [investigation, investigation] }
    expect(issuesOf(changed as DomainDefinition)).toEqual([
      expect.objectContaining({ code: 'DUPLICATE_ID', path: 'investigations[1].id' }),
    ])
    expect(issuesOf(withInvestigation({ id: 'ReviewClaim' }))).toEqual([
      expect.objectContaining({
        code: 'NAME_NOT_KEBAB_CASE',
        path: 'investigations[0].id',
      }),
    ])
  })

  it('reports a result activity placeholder that is not a proposal field, with the fields', () => {
    const activity = { propose: 'Proposes {offerId}', escalate: 'Hands over' }
    expect(issuesOf(withInvestigation({ activity }))).toEqual([
      {
        code: 'UNKNOWN_ACTIVITY_FIELD',
        contractType: 'InvestigationDefinition',
        path: 'investigations[0].activity.propose',
        message:
          'activity of investigation review-claim uses {offerId}, which is not a top-level proposal field',
        validValues: ['amountCents'],
      },
    ])
  })

  it('reports an empty result activity', () => {
    const activity = { propose: 'Proposes {amountCents}', escalate: ' ' }
    expect(issuesOf(withInvestigation({ activity }))).toEqual([
      expect.objectContaining({
        code: 'INVESTIGATION_ACTIVITY_EMPTY',
        path: 'investigations[0].activity.escalate',
      }),
    ])
  })

  it('reports an investigation without its file', () => {
    const directory = copyOfFixture()
    rmSync(join(directory, 'src/investigations/review-claim.ts'))
    expect(issuesOf(minimal, directory)).toEqual([
      expect.objectContaining({
        code: 'MISSING_SOURCE_FILE',
        contractType: 'InvestigationDefinition',
        path: 'src/investigations/review-claim.ts',
      }),
    ])
  })
})

describe('validateDomain on seeded invalid completion and labels', () => {
  it('reports a gate rule that is not a rule of the pack, with the rule ids', () => {
    const changed = { ...minimal, completion: { gateRule: 'R99', role: 'reviewer' } }
    expect(issuesOf(changed as DomainDefinition)).toEqual([
      {
        code: 'UNKNOWN_REFERENCE',
        contractType: 'DomainCompletion',
        path: 'completion.gateRule',
        message: 'completion gate rule R99 is not a rule of the rule pack',
        validValues: ['R01', 'R02', 'R03'],
      },
    ])
  })

  it('reports a completion role that is not declared', () => {
    const changed = { ...minimal, completion: { gateRule: 'R03', role: 'auditor' } }
    expect(issuesOf(changed as DomainDefinition)).toEqual([
      expect.objectContaining({ path: 'completion.role', validValues: ['reviewer'] }),
    ])
  })

  it('reports a case status without a label, with the statuses', () => {
    const { READY: _ready, ...statusLabels } = minimal.presentation.statusLabels
    const changed = { ...minimal, presentation: { ...minimal.presentation, statusLabels } }
    expect(issuesOf(changed as DomainDefinition)).toEqual([
      expect.objectContaining({
        code: 'MISSING_LABEL',
        contractType: 'DomainPresentation',
        path: 'presentation.statusLabels.READY',
        validValues: expect.arrayContaining(['READY', 'COMPLETED']),
      }),
    ])
  })

  it('reports a role without a label and a label for an undeclared role', () => {
    const changed = {
      ...minimal,
      presentation: { ...minimal.presentation, roleLabels: { auditor: 'Auditor' } },
    }
    expect(issuesOf(changed as DomainDefinition)).toEqual([
      expect.objectContaining({ code: 'MISSING_LABEL', path: 'presentation.roleLabels.reviewer' }),
      expect.objectContaining({
        code: 'UNKNOWN_REFERENCE',
        path: 'presentation.roleLabels.auditor',
      }),
    ])
  })
})

describe('validateDomain on console declarations', () => {
  const kindInput = { path: 'kind', label: 'Kind', type: 'choice' as const, choices: [] }
  const withPresentation = (extra: object) =>
    ({ ...minimal, presentation: { ...minimal.presentation, ...extra } }) as DomainDefinition
  const codesOf = (changed: DomainDefinition) => issuesOf(changed).map((found) => found.code)

  it('reports an input without choices, a groupBy that is no sibling and a repeated path', () => {
    const grouped = {
      ...kindInput,
      path: 'model',
      choices: [{ value: 'a', label: 'A' }],
      groupBy: 'maker',
    }
    const entryForm = {
      sections: [{ title: 'Basics', fields: [kindInput, grouped, kindInput] }],
      summary: [],
    }
    expect(codesOf(withPresentation({ entryForm }))).toEqual([
      'EMPTY_CHOICES',
      'UNKNOWN_ENTRY_PATH',
      'DUPLICATE_ENTRY_PATH',
      'EMPTY_CHOICES',
    ])
  })

  it('reports an empty section, incomplete summary rows and incomplete sample tags', () => {
    const entryForm = {
      sections: [{ title: 'Nothing' }],
      summary: [
        { label: 'Parts', path: 'parts', format: 'count' },
        { label: 'Route', path: 'parts', format: 'route' },
      ],
      sampleTags: [{ path: 'parts', minCount: 2 }, { path: 'kinds' }],
    }
    expect(codesOf(withPresentation({ entryForm }))).toEqual([
      'EMPTY_SECTION',
      'INCOMPLETE_SUMMARY_ROW',
      'INCOMPLETE_SUMMARY_ROW',
      'INCOMPLETE_SAMPLE_TAG',
      'INCOMPLETE_SAMPLE_TAG',
    ])
  })

  it('reports roles without an operator and unknown events', () => {
    const changed = withPresentation({
      operators: { byRole: {} },
      eventTexts: { 'case.exploded': { short: 'x' } },
      scopes: { part: { rule: '', name: 'part', idPath: 'partId' } },
    })
    expect(codesOf(changed)).toEqual(['MISSING_LABEL', 'UNKNOWN_EVENT', 'INCOMPLETE_SCOPE'])
  })

  it('reports an empty evidence label', () => {
    const changed = withPresentation({
      evidenceLabels: { photoRef: ' ' },
    })
    expect(issuesOf(changed).map((item) => `${item.code} ${item.path}`)).toEqual([
      'MISSING_LABEL presentation.evidenceLabels.photoRef',
    ])
  })

  it('reports an investigation status without a label', () => {
    const declared = {
      agentLabel: 'Agent',
      lead: 'x',
      confirmLabel: 'Go',
      nextStep: 'goes',
      proposalFields: [],
      statusLabels: { RUNNING: 'Running' },
    }
    const found = issuesOf(withPresentation({ investigation: declared })).filter(
      (item) => item.path === 'presentation.investigation.statusLabels',
    )
    expect(found.map((item) => item.message)).toContain(
      'investigation status PROPOSED has no label',
    )
    expect(found).toHaveLength(5)
  })
})
