import assert from 'node:assert/strict'
import { test } from 'node:test'
import { nonErrorDiagnostics, tolerantRuleLevels } from './check-lint-severity.mjs'

test('off and error levels pass, in either rule form', () => {
  const rules = { style: { a: 'off', b: 'error', c: { level: 'error', options: { max: 3 } } } }
  assert.deepEqual(tolerantRuleLevels(rules), [])
})

test('warn, info and on levels are reported with their rule path', () => {
  const rules = { style: { a: 'warn', b: { level: 'info' } }, suspicious: { c: 'on' } }
  assert.deepEqual(tolerantRuleLevels(rules), ['style.a', 'style.b', 'suspicious.c'])
})

test('option values are not read as levels', () => {
  const rules = { style: { a: { level: 'error', options: { cases: ['kebab-case'] } } } }
  assert.deepEqual(tolerantRuleLevels(rules), [])
})

test('only diagnostics below error are reported', () => {
  const diagnostic = (severity) => ({ severity, category: 'lint/x', location: { path: 'a.ts' } })
  const report = { diagnostics: [diagnostic('error'), diagnostic('warning'), diagnostic('info')] }
  assert.deepEqual(nonErrorDiagnostics(report), ['a.ts: warning lint/x', 'a.ts: info lint/x'])
})
