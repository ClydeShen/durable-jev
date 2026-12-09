import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

const SOURCE_FILE = /\.(ts|tsx|mts|cts|js|mjs|cjs|css)$/
const EXCLUDED = /(^|\/)(\.agents|\.claude|dist|node_modules)\/|\.api\.d\.ts$/
const CONTRACT_SOURCE = /^packages\/domain-contract\/src\//
const TEST_FILE = /\.(test|spec)\.|(^|\/)__tests__\//
const DIRECTIVE = /^(biome-ignore|@ts-expect-error|@vitest-environment|\/ <reference )/
const BASELINE_PATH = 'lint/comment-baseline.json'
const UPDATE_HINT = 'run `node scripts/check-comments.mjs --update`'

const isCss = (path) => path.endsWith('.css')

function isAllowed(path, comment) {
  const body = comment.slice(2)
  if (DIRECTIVE.test(body.trimStart())) return true
  const jsdoc = comment.startsWith('/**') && comment !== '/**/'
  return jsdoc && CONTRACT_SOURCE.test(path) && !TEST_FILE.test(path)
}

const isJsDocNode = (node) =>
  node.kind >= ts.SyntaxKind.FirstJSDocNode && node.kind <= ts.SyntaxKind.LastJSDocNode

function* leafTokens(node, sourceFile) {
  const children = node.getChildren(sourceFile).filter((child) => !isJsDocNode(child))
  if (children.length === 0) yield node
  for (const child of children) yield* leafTokens(child, sourceFile)
}

const isJsxText = (token) =>
  token.kind === ts.SyntaxKind.JsxText || token.kind === ts.SyntaxKind.JsxTextAllWhiteSpaces

function rangesAt(text, token) {
  if (isJsxText(token)) return []
  return [
    ...(ts.getLeadingCommentRanges(text, token.pos) ?? []),
    ...(ts.getTrailingCommentRanges(text, token.pos) ?? []),
  ]
}

function scriptRanges(path, text) {
  const sourceFile = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true)
  const byStart = new Map()
  for (const token of leafTokens(sourceFile, sourceFile)) {
    for (const range of rangesAt(text, token)) byStart.set(range.pos, range)
  }
  return [...byStart.values()].sort((a, b) => a.pos - b.pos)
}

function skipString(text, start) {
  const quote = text[start]
  let index = start + 1
  while (index < text.length && text[index] !== quote && text[index] !== '\n') {
    index += text[index] === '\\' ? 2 : 1
  }
  return index + 1
}

function cssRanges(text) {
  const ranges = []
  let index = 0
  while (index < text.length) {
    if (text[index] === '"' || text[index] === "'") index = skipString(text, index)
    else if (text.startsWith('/*', index)) {
      const close = text.indexOf('*/', index + 2)
      const end = close === -1 ? text.length : close + 2
      ranges.push({ pos: index, end })
      index = end
    } else index++
  }
  return ranges
}

const lineOf = (text, pos) => text.slice(0, pos).split('\n').length

export function findComments(path, text) {
  const ranges = isCss(path) ? cssRanges(text) : scriptRanges(path, text)
  return ranges
    .map((range) => ({ line: lineOf(text, range.pos), text: text.slice(range.pos, range.end) }))
    .filter((comment) => !isAllowed(path, comment.text))
}

export function compare(counts, baseline) {
  const over = Object.keys(counts).filter((path) => counts[path] > (baseline[path] ?? 0))
  const stale = Object.keys(baseline).filter((path) => (counts[path] ?? 0) < baseline[path])
  return { over, stale }
}

export function planUpdate(counts, baseline) {
  const refused = compare(counts, baseline).over
  const next = Object.fromEntries(Object.entries(counts).filter(([, count]) => count > 0))
  return { refused, next }
}

const sortedJson = (counts) => {
  const sorted = Object.fromEntries(
    Object.keys(counts)
      .sort()
      .map((path) => [path, counts[path]]),
  )
  return `${JSON.stringify(sorted, null, 2)}\n`
}

export const isInScope = (path) => SOURCE_FILE.test(path) && !EXCLUDED.test(path)

const listFiles = (root) =>
  execFileSync('git', ['ls-files', '-co', '--exclude-standard'], { cwd: root, encoding: 'utf8' })
    .split(/\r?\n/)
    .filter((path) => path && isInScope(path) && existsSync(join(root, path)))

function scan(root) {
  const files = listFiles(root)
  const found = new Map()
  for (const path of files) {
    const comments = findComments(path, readFileSync(join(root, path), 'utf8'))
    if (comments.length) found.set(path, comments)
  }
  return { scanned: files.length, found }
}

const countsOf = (found) =>
  Object.fromEntries([...found].map(([path, comments]) => [path, comments.length]))

const readBaseline = (root) => {
  const path = join(root, BASELINE_PATH)
  return existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : {}
}

const preview = (comment) => comment.text.split('\n')[0].slice(0, 120)

function overMessages(over, found) {
  return over.flatMap((path) => [
    ...found.get(path).map((comment) => `${path}:${comment.line}: ${preview(comment)}`),
    `${path}: new comments; put the text in names, types, tests or owned docs.`,
  ])
}

const staleMessages = (stale) => stale.map((path) => `${path}: baseline is stale; ${UPDATE_HINT}`)

function write(root, counts) {
  writeFileSync(join(root, BASELINE_PATH), sortedJson(counts))
}

function runUpdate(root, found, baseline) {
  const { refused, next } = planUpdate(countsOf(found), baseline)
  if (refused.length) {
    process.stderr.write(`refusing to update; comments increased in:\n${refused.join('\n')}\n`)
    process.exitCode = 1
    return
  }
  write(root, next)
}

function runCheck(found, scanned, baseline) {
  const { over, stale } = compare(countsOf(found), baseline)
  const lines = [...overMessages(over, found), ...staleMessages(stale)]
  if (lines.length) {
    process.stderr.write(`${lines.join('\n')}\n`)
    process.exitCode = 1
    return
  }
  const total = Object.values(baseline).reduce((sum, count) => sum + count, 0)
  process.stdout.write(
    `${scanned} files scanned; ${total} comments in baseline across ${Object.keys(baseline).length} files; no new comments.\n`,
  )
}

function main(root, flag) {
  const { scanned, found } = scan(root)
  if (flag === '--init') write(root, countsOf(found))
  else if (flag === '--update') runUpdate(root, found, readBaseline(root))
  else runCheck(found, scanned, readBaseline(root))
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(resolve(fileURLToPath(new URL('..', import.meta.url))), process.argv[2])
}
