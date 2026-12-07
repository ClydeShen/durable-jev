import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { checkVocabulary, parseAvoided, termPatterns } from './check-vocabulary.mjs'

const CORE = `# Rule core\n\n**Lookup table**:\nA table.\n_Avoid_: decision table, dispatch\n\n**Agent**:\nA service.\n_Avoid_: rule service (as the name)\n`
const DOMAIN = `# Logistics\n\n**Release**:\nCompletion.\n_Avoid_: ship\n`
const MAP = `# Map\n\n- [Rule core](GLOSSARY.md): core\n- [Logistics](packages/logistics/GLOSSARY.md): first\n`

function fixture(files, config) {
  const root = mkdtempSync(join(tmpdir(), 'vocab-'))
  const all = {
    'GLOSSARY.md': CORE,
    'GLOSSARY-MAP.md': MAP,
    'packages/logistics/GLOSSARY.md': DOMAIN,
    ...files,
  }
  for (const [path, content] of Object.entries(all)) {
    mkdirSync(dirname(join(root, path)), { recursive: true })
    writeFileSync(join(root, path), content)
  }
  const base = { reviewOnly: { 'core:rule service': 'reason' }, exclude: [], exceptions: [] }
  const result = checkVocabulary(root, {
    files: Object.keys(files),
    config: { ...base, ...config },
  })
  rmSync(root, { recursive: true, force: true })
  return result
}

test('parses terms, qualifiers and preferred terms', () => {
  const entries = parseAvoided(CORE, 'core', 'GLOSSARY.md')
  assert.deepEqual(
    entries.map((entry) => [entry.key, entry.qualifier, entry.preferred]),
    [
      ['core:decision table', '', 'Lookup table'],
      ['core:dispatch', '', 'Lookup table'],
      ['core:rule service', 'as the name', 'Agent'],
    ],
  )
})

test('a qualified entry missing from reviewOnly is unclassified', () => {
  const { problems } = fixture({}, { reviewOnly: {} })
  assert.equal(problems.length, 1)
  assert.match(problems[0], /unclassified avoided term "rule service"/)
})

test('a config entry absent from the glossaries is stale', () => {
  const { problems } = fixture({}, { reviewOnly: { 'core:rule service': 'r', 'core:gone': 'r' } })
  assert.match(problems.join('\n'), /stale reviewOnly entry "core:gone"/)
})

test('identifier forms of a multi-word term match', () => {
  for (const text of [
    'decision table',
    'decisionTable',
    'DecisionTable',
    'decision-table',
    'decision_table',
    'Decision Tables',
  ]) {
    const hits = fixture({ 'a.ts': `const x = '${text}'\n` }).hits
    assert.equal(hits.length, 1, text)
  }
  assert.equal(termPatterns('decision table').length, 2)
})

test('word boundaries hold', () => {
  const { hits } = fixture({ 'a.ts': 'dispatcher redispatch dispatchers\n' })
  assert.equal(hits.length, 0)
})

test('a hit reports file, line, found text and preferred term', () => {
  const { hits } = fixture({ 'a.md': 'one\ntwo dispatch\n' })
  assert.equal(
    hits[0].message,
    'a.md:2: "dispatch" is retired; use "Lookup table" (GLOSSARY.md: Lookup table)',
  )
})

test('a domain term applies only inside the domain directory', () => {
  const { hits } = fixture({ 'a.md': 'ship it\n', 'packages/logistics/b.md': 'ship it\n' })
  assert.deepEqual(
    hits.map((hit) => hit.file),
    ['packages/logistics/b.md'],
  )
})

test('excluded paths and glossary files are skipped', () => {
  const files = { 'docs/archive/old.md': 'dispatch\n', 'docs/new.md': 'dispatch\n' }
  const { hits } = fixture(files, { exclude: [{ pattern: 'docs/archive/**', reason: 'frozen' }] })
  assert.deepEqual(
    hits.map((hit) => hit.file),
    ['docs/new.md'],
  )
})

test('an exception suppresses exactly its file and term', () => {
  const files = { 'a.md': 'dispatch and decision table\n', 'b.md': 'dispatch\n' }
  const { hits } = fixture(files, {
    exceptions: [{ file: 'a.md', term: 'dispatch', reason: 'states the rename' }],
  })
  assert.deepEqual(
    hits.map((hit) => [hit.file, hit.found]),
    [
      ['a.md', 'decision table'],
      ['b.md', 'dispatch'],
    ],
  )
})

test('non-text files are not scanned', () => {
  assert.equal(fixture({ 'a.png': 'dispatch\n' }).hits.length, 0)
})
