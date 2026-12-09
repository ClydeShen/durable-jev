import assert from 'node:assert/strict'
import { test } from 'node:test'
import { compare, findComments, isInScope, planUpdate } from './check-comments.mjs'

const lines = (path, text) => findComments(path, text).map((comment) => comment.line)

test('line and block comments are found with their line', () => {
  assert.deepEqual(lines('a.ts', 'const a = 1 // x\n/* y */\nconst b = 2\n'), [1, 2])
})

test('JSDoc is allowed only in non-test domain-contract source', () => {
  const text = '/** doc */\nexport const a = 1\n'
  assert.equal(findComments('packages/domain-contract/src/a.ts', text).length, 0)
  assert.equal(findComments('packages/domain-contract/src/a.test.ts', text).length, 1)
  assert.equal(findComments('packages/other/src/a.ts', text).length, 1)
  assert.equal(findComments('packages/domain-contract/src/a.ts', '// x\n').length, 1)
})

test('tool directives are allowed', () => {
  const text = [
    '// biome-ignore lint/x: reason',
    '/// <reference types="node" />',
    '// @ts-expect-error because',
    '/* @vitest-environment jsdom */',
    '',
  ].join('\n')
  assert.equal(findComments('a.ts', text).length, 0)
})

test('shebang is not a comment', () => {
  assert.equal(findComments('a.mjs', '#!/usr/bin/env node\nconst a = 1\n').length, 0)
})

test('strings, URLs and regex literals are not comments', () => {
  const text = [
    "const a = 'https://example.com/x'",
    'const b = "/* not */"',
    'const c = /\\/\\/x/g',
    'const d = /[/*]/',
    "const e = 'it\\'s // fine'",
    '',
  ].join('\n')
  assert.equal(findComments('a.ts', text).length, 0)
})

test('template literals, including nested substitutions, are not comments', () => {
  const text = [
    'const a = `a//b`',
    `const b = \`x \${1} // y \${\`z // \${2}\`} /* w */\``,
    `const c = \`\${{ k: 1 }.k}//\``,
    '',
  ].join('\n')
  assert.equal(findComments('a.ts', text).length, 0)
})

test('a comment inside a template substitution is found', () => {
  assert.deepEqual(lines('a.ts', `const a = \`x \${1 /* c */} y\`\n`), [1])
})

test('trailing comment after a template literal is found', () => {
  assert.deepEqual(lines('a.ts', 'const a = `x` // c\nconst b = 1\n'), [1])
})

test('TSX JSX text with // is not a comment but {/* x */} is', () => {
  const text = 'export const a = <p> // text\n  https://x.y\n  {/* x */}\n</p>\n'
  assert.deepEqual(lines('a.tsx', text), [3])
})

test('CSS comments are found and strings containing /* are not', () => {
  assert.deepEqual(
    lines('a.css', 'a { color: red; } /* x */\nb::before { content: "/* y */"; }\n'),
    [1],
  )
  assert.equal(findComments('a.css', "a::after { content: '/*' }\n").length, 0)
})

test('scope excludes skills, dist, node_modules and generated API files', () => {
  assert.equal(isInScope('scripts/a.mjs'), true)
  for (const path of [
    '.agents/skills/a.mjs',
    '.claude/skills/a.mjs',
    'packages/x/dist/a.js',
    'node_modules/a.js',
    'packages/x/a.api.d.ts',
    'README.md',
  ]) {
    assert.equal(isInScope(path), false, path)
  }
})

test('compare passes on equal counts', () => {
  assert.deepEqual(compare({ 'a.ts': 2 }, { 'a.ts': 2 }), { over: [], stale: [] })
})

test('compare fails over the baseline and for a new file', () => {
  assert.deepEqual(compare({ 'a.ts': 3, 'b.ts': 1 }, { 'a.ts': 2 }).over, ['a.ts', 'b.ts'])
})

test('compare reports a lower count or a vanished file as stale', () => {
  assert.deepEqual(compare({ 'a.ts': 1 }, { 'a.ts': 2, 'b.ts': 1 }).stale, ['a.ts', 'b.ts'])
})

test('update is refused on an increase or a new file and may lower counts', () => {
  assert.deepEqual(planUpdate({ 'a.ts': 3 }, { 'a.ts': 2 }).refused, ['a.ts'])
  assert.deepEqual(planUpdate({ 'b.ts': 1 }, { 'a.ts': 2 }).refused, ['b.ts'])
  assert.deepEqual(planUpdate({ 'a.ts': 1 }, { 'a.ts': 2, 'b.ts': 1 }), {
    refused: [],
    next: { 'a.ts': 1 },
  })
})
