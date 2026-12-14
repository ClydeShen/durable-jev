import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { loadRulePack, RulePackError } from './rule-pack.js'

const materials = mkdtempSync(join(tmpdir(), 'durable-jev-rule-pack-'))
afterAll(() => rmSync(materials, { recursive: true, force: true }))

writeFileSync(
  join(materials, 'policy-parameters.json'),
  JSON.stringify({ policyVersion: 'policy-v1', parameters: { maxItems: 5 } }),
)

writeFileSync(
  join(materials, 'rules.json'),
  JSON.stringify({
    ruleSetVersion: 'r1',
    rootScope: 'claim',
    selection: {
      classifierRuleId: 'R02',
      scope: 'item',
      dimension: 'categories',
    },
    rules: [
      {
        ruleId: 'R01',
        version: '1',
        title: 'Claim complete',
        owner: 'claim-coordination',
        scope: 'claim',
        dependsOn: [],
        evaluation: { kind: 'expression', ref: 'R01' },
        expression: { passWhen: 'count(items) <= params.maxItems' },
        unknownPolicy: 'block',
        inputPaths: ['claim.items'],
        parameters: ['maxItems'],
        invalidationTriggers: ['items'],
      },
      {
        ruleId: 'R02',
        version: '1',
        title: 'Item classification',
        owner: 'item-assurance',
        scope: 'item',
        dependsOn: [],
        evaluation: { kind: 'judgement', ref: 'R02' },
        judgement: {
          promptVersion: 'q1-v1',
          question: {
            kind: 'choice',
            text: 'Select applicable categories',
            options: { alpha: 'Alpha' },
          },
          state: { code: 'item.code' },
          passWhen: { selectChoicesAtLeast: 0.5 },
        },
        unknownPolicy: 'block',
        inputPaths: ['item.code'],
        parameters: [],
        invalidationTriggers: ['items'],
      },
      {
        ruleId: 'R03',
        version: '1',
        title: 'Code check',
        owner: 'claim-coordination',
        scope: 'claim',
        dependsOn: ['R01', 'R02'],
        evaluation: { kind: 'code', ref: 'R03' },
        unknownPolicy: 'block',
        inputPaths: [],
        parameters: [],
        invalidationTriggers: ['items'],
      },
      {
        ruleId: 'R04',
        version: '1',
        title: 'Release decision',
        owner: 'claim-coordination',
        scope: 'claim',
        applicability: { categories: ['alpha'] },
        dependsOn: ['R02', 'R03'],
        evaluation: { kind: 'combinator', ref: 'R04' },
        combiner: { op: 'ref', ruleId: 'R03' },
        unknownPolicy: 'block',
        inputPaths: [],
        parameters: [],
        invalidationTriggers: ['items'],
      },
    ],
  }),
)

writeFileSync(
  join(materials, 'policy-v1.md'),
  `# Inspection Policy

| Document No. | POL-001 |
|---|---|

## 1. Purpose

Defines release rules for claims.

## 2. Scope

Applies to all incoming claims.

## Part A. Claim basics

**R01 Claim complete.** Applies to: the claim. The claim must have at most five items.

**R02 Item classification.** Applies to: each item. Classify each item into categories.

**R03 Code check.** Applies to: the claim. Runs the registered code evaluator.

**R04 Release decision.** Applies to: the claim. Requires R03 to pass.

## Schedule A. Category extensions

**R04** is extended: release also requires category alpha review.

### A.AL Alpha category

Category alpha requires an inspection sign-off.

## Revision history

| Version | Summary |
|---|---|
| 1.0 | Initial issue |
`,
)

describe('loadRulePack', () => {
  it('loads the policy-v1 materials without validation issues', () => {
    const pack = loadRulePack(materials, new Set(['R03']), {
      rootScope: 'claim',
      classification: { scope: 'item', dimension: 'categories' },
    })
    expect(pack.policyVersion).toBe('policy-v1')
    expect(pack.ruleSet.rules.map((rule) => rule.ruleId)).toContain('R04')
  })

  it('finds the policy clause of every rule, with later amendments', () => {
    const pack = loadRulePack(materials, new Set(['R03']), {
      rootScope: 'claim',
      classification: { scope: 'item', dimension: 'categories' },
    })
    const missing = pack.ruleSet.rules.filter((rule) => !pack.clauses.has(rule.ruleId))
    expect(missing.map((rule) => rule.ruleId)).toEqual([])
    expect(pack.clauses.get('R01')).toEqual({
      section: 'Part A. Claim basics',
      paragraphs: [
        'R01 Claim complete. Applies to: the claim. The claim must have at most five items.',
      ],
    })
    expect(pack.clauses.get('R04')?.paragraphs.at(-1)).toBe(
      'Schedule A. Category extensions: R04 is extended: release also requires category alpha review.',
    )
  })

  it('keeps the policy text in its sections, as written', () => {
    const { policy } = loadRulePack(materials, new Set(['R03']), {
      rootScope: 'claim',
      classification: { scope: 'item', dimension: 'categories' },
    })
    expect(policy.title).toBe('Inspection Policy')
    expect(policy.preamble[0]).toMatch(/^\| Document No\. \|/)
    expect(policy.sections.map((section) => section.heading).slice(0, 3)).toEqual([
      '1. Purpose',
      '2. Scope',
      'Part A. Claim basics',
    ])
    expect(policy.sections.find((section) => section.heading.startsWith('A.AL'))?.level).toBe(3)
    expect(policy.sections.at(-1)?.heading).toBe('Revision history')
  })

  it('refuses to start when a code evaluator is not registered', () => {
    expect(() => loadRulePack(materials, new Set(), { rootScope: 'claim' })).toThrow(RulePackError)
  })
})
