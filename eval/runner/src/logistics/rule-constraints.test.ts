import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { type RuleSet, ruleSetInput } from '@durable-jev/rule-engine'
import { afterEach, describe, expect, it } from 'vitest'
import { loadLogisticsRulePack, materials } from './domain.js'

const copies: string[] = []

afterEach(() => {
  for (const directory of copies.splice(0)) rmSync(directory, { recursive: true })
})

function candidate(change: (rules: RuleSet) => void): string {
  const directory = mkdtempSync(join(tmpdir(), 'durable-jev-rule-constraints-'))
  copies.push(directory)
  cpSync(materials, directory, { recursive: true })
  const rulesPath = join(directory, 'rules.json')
  const document = ruleSetInput(JSON.parse(readFileSync(rulesPath, 'utf8')), {}) as RuleSet
  change(document)
  writeFileSync(rulesPath, JSON.stringify(document))
  return directory
}

describe('logistics rule constraints', () => {
  it.each(['owner', 'scope', 'invalidation'] as const)(
    'rejects a foreign %s at the logistics boundary',
    (field) => {
      const directory = candidate((document) => {
        const rule = document.rules[0]
        if (!rule) throw new Error('missing rule')
        if (field === 'owner') rule.owner = 'record-review'
        if (field === 'scope') rule.scope = 'record'
        if (field === 'invalidation') rule.invalidationTriggers = ['record']
      })
      expect(() => loadLogisticsRulePack(directory)).toThrow('DOMAIN')
    },
  )

  it('rejects a foreign approval role', () => {
    const directory = candidate((document) => {
      const step = document.rules.find((rule) => rule.humanGate)?.humanGate?.steps[0]
      if (!step) throw new Error('missing approval step')
      step.requiredRole = 'recordReviewer'
    })
    expect(() => loadLogisticsRulePack(directory)).toThrow('DOMAIN')
  })

  it('rejects a root scope that conflicts with domain assembly', () => {
    const directory = candidate((document) => {
      document.rootScope = 'record'
    })
    expect(() => loadLogisticsRulePack(directory)).toThrow('DOMAIN')
  })

  it('rejects an unsupported selection dimension rather than discarding it', () => {
    const directory = candidate((document) => {
      const rule = document.rules.find((entry) => entry.applicability)
      if (!rule) throw new Error('missing extension rule')
      rule.applicability = { ...rule.applicability, riskLevels: ['high'] }
    })
    expect(() => loadLogisticsRulePack(directory)).toThrow('UNKNOWN_APPLICABILITY')
  })

  it('continues to require applicability for logistics extension rules', () => {
    const directory = candidate((document) => {
      const rule = document.rules.find((entry) => entry.applicability)
      if (!rule) throw new Error('missing extension rule')
      rule.applicability = {}
    })
    expect(() => loadLogisticsRulePack(directory)).toThrow('MISSING_APPLICABILITY')
  })

  it('continues to require a complete lookup table for the logistics categories', () => {
    const directory = candidate((document) => {
      document.lookupTable.pop()
    })
    expect(() => loadLogisticsRulePack(directory)).toThrow('LOOKUP_TABLE_INCOMPLETE')
  })

  it('rejects a category outside the logistics vocabulary', () => {
    const directory = candidate((document) => {
      document.lookupTable.push({ categories: ['motor', 'motor'], outcome: 'allowed' })
    })
    expect(() => loadLogisticsRulePack(directory)).toThrow('LOOKUP_TABLE_CATEGORY')
  })
})
