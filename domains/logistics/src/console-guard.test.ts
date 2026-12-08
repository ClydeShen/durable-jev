import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import logistics from './index.js'

const webSources = join(import.meta.dirname, '../../../apps/web/src')

const rules = JSON.parse(
  readFileSync(join(logistics.materialsDirectory, 'rules.json'), 'utf8'),
) as { rules: { humanGate?: { evidenceRequirements: string[] } }[] }

const evidenceKeys = rules.rules.flatMap((rule) => rule.humanGate?.evidenceRequirements ?? [])

const completed = logistics.presentation.completionAction?.doneLabel.replace(/^\W+|ed$/g, '')

const words = [
  ...Object.keys(logistics.presentation.roleLabels),
  ...evidenceKeys,
  ...logistics.agents.map((agent) => agent.id),
  ...Object.keys(logistics.presentation.scopes ?? {}),
  ...(completed ? [completed] : []),
].map((word) => word.toLowerCase())

const filesUnder = (directory: string): string[] =>
  readdirSync(directory, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? filesUnder(join(directory, entry.name)) : [join(directory, entry.name)],
  )

describe('the console sources', () => {
  it('derive the words to keep out from the real logistics declaration', () => {
    expect(words).toContain('technicalevaluator')
    expect(words).toContain('sealnumber')
    expect(words).toContain('cargo-assurance')
    expect(words).toContain('dispatch')
  })

  it('hold no word that only the logistics declaration may use', () => {
    const found = filesUnder(webSources)
      .filter((file) => /\.(tsx?|css)$/.test(file) && !file.includes('.test.'))
      .flatMap((file) => {
        const text = readFileSync(file, 'utf8')
        return words
          .filter((word) => new RegExp(String.raw`\b${word}\b`, 'i').test(text))
          .map((word) => `${file.slice(webSources.length)}: ${word}`)
      })
    expect(found).toEqual([])
  })
})
