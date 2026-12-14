import { describe, expect, it } from 'vitest'

interface RulesDocument {
  rules: {
    ruleId: string
    evaluator: { kind: string }
  }[]
}

const roleFiles = import.meta.glob<string>('./roles/*/*.{ts,tsx}', {
  eager: true,
  query: '?raw',
  import: 'default',
})

const taskFiles = import.meta.glob<string>('./tasks/*.tsx', {
  eager: true,
  query: '?raw',
  import: 'default',
})

const vocabularyFiles = import.meta.glob<string>('../../src/vocabulary.ts', {
  eager: true,
  query: '?raw',
  import: 'default',
})

const rulesFiles = import.meta.glob<string>('../../materials/rules.json', {
  eager: true,
  query: '?raw',
  import: 'default',
})

function toKebabRole(role: string): string {
  return role.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase()
}

function parseDeclaredRoles(vocabularySource: string): string[] {
  const match = vocabularySource.match(/export const roles = \[([\s\S]*?)\] as const/)
  if (!match?.[1]) return []
  return [...match[1].matchAll(/'([^']+)'/g)]
    .map((entry) => entry[1])
    .filter((value): value is string => Boolean(value))
    .map(toKebabRole)
}

function parseHumanGateRuleIds(rulesJson: string): string[] {
  const parsed = JSON.parse(rulesJson) as RulesDocument
  return parsed.rules
    .filter((rule) => rule.evaluator.kind === 'humanGate')
    .map((rule) => rule.ruleId.toLowerCase())
}

function scanRoleFolders(roleFilePaths: readonly string[]): {
  foldersFound: Set<string>
  workspacesFound: Set<string>
} {
  const foldersFound = new Set<string>()
  const workspacesFound = new Set<string>()
  for (const path of roleFilePaths) {
    const match = path.match(/^\.\/roles\/([^/]+)\/([^/]+)$/)
    const folder = match?.[1]
    const file = match?.[2]
    if (folder && file) {
      foldersFound.add(folder)
      if (file === 'workspace.tsx') workspacesFound.add(folder)
    }
  }
  return { foldersFound, workspacesFound }
}

function validateRoleFolders(
  roleFilePaths: readonly string[],
  declaredRoles: ReadonlySet<string>,
): string[] {
  const { foldersFound, workspacesFound } = scanRoleFolders(roleFilePaths)
  const problems: string[] = []

  for (const folder of foldersFound) {
    if (!declaredRoles.has(folder)) problems.push(`undeclared role folder: src/roles/${folder}`)
    if (!workspacesFound.has(folder)) {
      problems.push(`missing workspace.tsx in src/roles/${folder}`)
    }
  }

  for (const role of declaredRoles) {
    if (!workspacesFound.has(role)) {
      problems.push(`missing role workspace for declared role: src/roles/${role}/workspace.tsx`)
    }
  }

  return problems
}

function validateTaskFiles(
  taskFilePaths: readonly string[],
  humanGateRules: ReadonlySet<string>,
): string[] {
  const problems: string[] = []
  for (const path of taskFilePaths) {
    const name = path.match(/^\.\/tasks\/([^/]+)\.tsx$/)?.[1]
    if (!name || name === 'default' || name.endsWith('.test')) continue
    if (name !== name.toLowerCase()) {
      problems.push(`task file must be lowercase: src/tasks/${name}.tsx`)
    }
    if (!humanGateRules.has(name.toLowerCase())) {
      problems.push(`undeclared humanGate task form: src/tasks/${name}.tsx`)
    }
  }
  return problems
}

function validateLogisticsUiLayout(input: {
  roleFilePaths: readonly string[]
  taskFilePaths: readonly string[]
  vocabularySource: string
  rulesJson: string
}): string[] {
  const declaredRoles = new Set(parseDeclaredRoles(input.vocabularySource))
  const humanGateRules = new Set(parseHumanGateRuleIds(input.rulesJson))
  return [
    ...validateRoleFolders(input.roleFilePaths, declaredRoles),
    ...validateTaskFiles(input.taskFilePaths, humanGateRules),
  ]
}

describe('logistics UI self-explaining layout', () => {
  const vocabularySource = Object.values(vocabularyFiles)[0] ?? ''
  const rulesJson = Object.values(rulesFiles)[0] ?? '{"rules":[]}'

  it('discovers the declared roles and humanGate rules from domain sources', () => {
    expect(parseDeclaredRoles(vocabularySource)).toEqual([
      'transport-planner',
      'compliance-reviewer',
      'quality-reviewer',
      'commercial-manager',
      'warehouse-operator',
      'dispatcher',
    ])
    expect(parseHumanGateRuleIds(rulesJson)).toEqual([
      'r13',
      'r20',
      'r21',
      'r22',
      'r34',
      'r35',
      'r39',
      'cust-medi-5',
    ])
  })

  it('matches every role folder and task file against domain declarations', () => {
    const problems = validateLogisticsUiLayout({
      roleFilePaths: Object.keys(roleFiles),
      taskFilePaths: Object.keys(taskFiles),
      vocabularySource,
      rulesJson,
    })
    expect(problems).toEqual([])
  })

  it('rejects undeclared role folders, missing role workspaces, and undeclared task forms', () => {
    const problems = validateLogisticsUiLayout({
      roleFilePaths: [
        './roles/transport-planner/workspace.tsx',
        './roles/fake-role/workspace.tsx',
        './roles/dispatcher/other.tsx',
      ],
      taskFilePaths: ['./tasks/default.tsx', './tasks/r999.tsx', './tasks/R22.tsx'],
      vocabularySource,
      rulesJson,
    })
    expect(problems).toContain('undeclared role folder: src/roles/fake-role')
    expect(problems).toContain('missing workspace.tsx in src/roles/dispatcher')
    expect(problems).toContain(
      'missing role workspace for declared role: src/roles/warehouse-operator/workspace.tsx',
    )
    expect(problems).toContain('undeclared humanGate task form: src/tasks/r999.tsx')
    expect(problems).toContain('task file must be lowercase: src/tasks/R22.tsx')
  })
})
