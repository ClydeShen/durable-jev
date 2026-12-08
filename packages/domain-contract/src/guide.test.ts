import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import {
  caseStatuses,
  evaluationKinds,
  extensionPoints,
  judgeNames,
  questionKinds,
  ruleStatuses,
} from './index.js'

const guidePath = fileURLToPath(new URL('../guide.md', import.meta.url))
const agentsPath = fileURLToPath(new URL('../../../domains/AGENTS.md', import.meta.url))
const guide = readFileSync(guidePath, 'utf8')
const agentsFile = readFileSync(agentsPath, 'utf8')

const lineCount = (text: string): number => text.replace(/\r\n/g, '\n').trimEnd().split('\n').length

/** The headings of a markdown text that name `key` in backticks, such as "### `rulePack`". */
const hasSection = (key: string): boolean =>
  guide.split(/\r?\n/).some((line) => /^#{2,4} /.test(line) && line.includes(`\`${key}\``))

function relativeLinks(markdown: string): string[] {
  return [...markdown.matchAll(/\]\(([^)\s]+)\)/g)]
    .map((match) => match[1] ?? '')
    .filter((target) => !/^[a-z]+:/.test(target) && !target.startsWith('#'))
    .map((target) => target.split('#')[0] ?? '')
}

describe('guide.md covers the registry', () => {
  it.each(Object.keys(extensionPoints))('has a section for extension point %s', (key) => {
    expect(hasSection(key), `add a heading containing \`${key}\` to guide.md`).toBe(true)
  })

  it.each(evaluationKinds)('has a section for evaluation kind %s', (kind) => {
    expect(hasSection(kind), `add a heading containing \`${kind}\` to guide.md`).toBe(true)
  })
})

describe('guide.md names every judge and question kind', () => {
  it.each(judgeNames)('mentions judge %s', (judge) => {
    expect(guide, `mention \`${judge}\` in guide.md`).toContain(`\`${judge}\``)
  })

  it.each(questionKinds)('mentions question kind %s', (kind) => {
    expect(guide, `mention \`${kind}\` in guide.md`).toContain(`\`${kind}\``)
  })
})

describe('guide.md names every rule status', () => {
  it.each(ruleStatuses)('mentions %s', (status) => {
    expect(guide, `mention \`${status}\` in guide.md`).toContain(`\`${status}\``)
  })
})

describe('guide.md names every case status', () => {
  it.each(caseStatuses)('mentions %s', (status) => {
    expect(guide, `mention \`${status}\` in guide.md`).toContain(`\`${status}\``)
  })
})

describe('guide documents stay within their size budget', () => {
  it('keeps guide.md to at most 400 lines', () => {
    expect(lineCount(guide)).toBeLessThanOrEqual(400)
  })

  it('keeps domains/AGENTS.md to at most 20 lines', () => {
    expect(lineCount(agentsFile)).toBeLessThanOrEqual(20)
  })
})

describe('guide documents link only to files that exist', () => {
  it.each([
    ['guide.md', guidePath, guide],
    ['domains/AGENTS.md', agentsPath, agentsFile],
  ])('every relative link in %s resolves', (_name, path, text) => {
    const missing = relativeLinks(text).filter(
      (target) => target !== '' && !existsSync(resolve(dirname(path), target)),
    )
    expect(missing).toEqual([])
  })
})
