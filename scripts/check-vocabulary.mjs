import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const TEXT_FILE = /\.(md|ts|tsx|mjs|cjs|json|yml)$/
const CORE = 'core'

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

// Splits on commas that are not inside parentheses.
function splitItems(text) {
  const items = []
  let depth = 0
  let current = ''
  for (const char of text) {
    if (char === '(') depth++
    if (char === ')') depth--
    if (char === ',' && depth === 0) {
      items.push(current)
      current = ''
    } else current += char
  }
  items.push(current)
  return items.map((item) => item.trim()).filter(Boolean)
}

function parseItem(item, preferred, scope, glossary) {
  const [, term, qualifier = ''] = item.match(/^(.*?)\s*(?:\((.*)\))?$/)
  return { key: `${scope}:${term.toLowerCase()}`, term, qualifier, preferred, scope, glossary }
}

/** Parses every `_Avoid_:` line into entries of term, preferred term and qualifier. */
export function parseAvoided(markdown, scope, glossary) {
  const entries = []
  let preferred = ''
  for (const line of markdown.split(/\r?\n/)) {
    preferred = line.match(/^\*\*(.+?)\*\*:$/)?.[1] ?? preferred
    const avoid = line.match(/^_Avoid_:\s*(.+)$/)
    if (avoid) {
      entries.push(
        ...splitItems(avoid[1]).map((item) => parseItem(item, preferred, scope, glossary)),
      )
    }
  }
  return entries
}

/** Reads the core glossary and every domain glossary linked from GLOSSARY-MAP.md. */
function loadGlossaries(root) {
  const map = readFileSync(join(root, 'GLOSSARY-MAP.md'), 'utf8')
  const links = [...map.matchAll(/^- \[[^\]]+\]\(([^)]+GLOSSARY\.md)\)/gm)].map((match) => match[1])
  const glossaries = [{ path: 'GLOSSARY.md', scope: CORE, directory: '' }]
  for (const path of links) {
    if (path === 'GLOSSARY.md') continue
    const directory = dirname(path)
    glossaries.push({ path, scope: directory.split('/').at(-1), directory })
  }
  return glossaries.map((glossary) => ({
    ...glossary,
    entries: parseAvoided(
      readFileSync(join(root, glossary.path), 'utf8'),
      glossary.scope,
      glossary.path,
    ),
  }))
}

/** Regexes for a term: the spoken form plus camelCase, PascalCase, kebab-case and snake_case. */
export function termPatterns(term) {
  const words = term.split(/[\s-]+/).filter(Boolean)
  const edge = (body, flags) => new RegExp(`(?<![A-Za-z0-9])${body}s?(?![A-Za-z0-9])`, flags)
  const patterns = [edge(words.map(escapeRegExp).join('[\\s_-]+'), 'i')]
  if (words.length > 1) {
    const capital = (word) => escapeRegExp(word[0].toUpperCase() + word.slice(1).toLowerCase())
    const joined = words.slice(1).map(capital).join('')
    patterns.push(
      edge(
        `[${words[0][0].toLowerCase()}${words[0][0].toUpperCase()}]${escapeRegExp(words[0].slice(1).toLowerCase())}${joined}`,
        '',
      ),
    )
  }
  return patterns
}

function globToRegExp(glob) {
  const source = glob
    .split('**')
    .map((part) => part.split('*').map(escapeRegExp).join('[^/]*'))
    .join('.*')
  return new RegExp(`^${source}$`)
}

const trackedFiles = (root) =>
  execFileSync('git', ['ls-files'], { cwd: root, encoding: 'utf8' }).split(/\r?\n/).filter(Boolean)

const reasonProblems = (rules) =>
  rules
    .filter((rule) => !rule.reason)
    .map((rule) => `config entry ${JSON.stringify(rule)} needs a reason`)

function classificationProblems(entries, reviewOnly) {
  const known = new Set(entries.map((entry) => entry.key))
  const unclassified = entries
    .filter((entry) => entry.qualifier && !(entry.key in reviewOnly))
    .map(
      (entry) =>
        `unclassified avoided term "${entry.term}" (${entry.qualifier}) in ${entry.glossary}: add "${entry.key}" to reviewOnly in lint/vocabulary.json`,
    )
  const stale = Object.keys(reviewOnly)
    .filter((key) => !known.has(key))
    .map((key) => `stale reviewOnly entry "${key}": it is in no glossary`)
  return [
    ...unclassified,
    ...stale,
    ...reasonProblems(Object.entries(reviewOnly).map(([key, reason]) => ({ key, reason }))),
  ]
}

function collectCheckedTerms(entries, reviewOnly) {
  const checked = new Map()
  for (const entry of entries) {
    if (entry.key in reviewOnly || entry.qualifier) continue
    const existing = checked.get(entry.key)
    if (existing) existing.preferred.add(entry.preferred)
    else
      checked.set(entry.key, {
        ...entry,
        preferred: new Set([entry.preferred]),
        patterns: termPatterns(entry.term),
      })
  }
  return checked
}

function findHits(file, content, term, line) {
  const preferred = [...term.preferred]
  return term.patterns.flatMap((pattern) =>
    [...content.matchAll(new RegExp(pattern.source, `${pattern.flags}g`))].map((match) => ({
      file,
      line: line(match.index),
      found: match[0],
      message: `${file}:${line(match.index)}: "${match[0]}" is retired; use "${preferred.join('" or "')}" (${term.glossary}: ${preferred.join(', ')})`,
    })),
  )
}

const inScope = (term, file, glossaries) =>
  term.scope === CORE ||
  file.startsWith(`${glossaries.find((glossary) => glossary.scope === term.scope).directory}/`)

const isExcepted = (exceptions, file, term) =>
  exceptions.some(
    (rule) => rule.file === file && rule.term.toLowerCase() === term.term.toLowerCase(),
  )

/**
 * Returns { problems, hits, scanned }. `problems` are configuration failures
 * (unclassified or stale entries); `hits` are retired terms found in files.
 */
export function checkVocabulary(root, { files = trackedFiles(root), config } = {}) {
  const settings = config ?? JSON.parse(readFileSync(join(root, 'lint/vocabulary.json'), 'utf8'))
  const glossaries = loadGlossaries(root)
  const entries = glossaries.flatMap((glossary) => glossary.entries)
  const exclude = settings.exclude ?? []
  const exceptions = settings.exceptions ?? []
  const problems = [
    ...classificationProblems(entries, settings.reviewOnly ?? {}),
    ...reasonProblems([...exclude, ...exceptions]),
  ]
  const checkedTerms = collectCheckedTerms(entries, settings.reviewOnly ?? {})
  const skipped = new Set(glossaries.map((glossary) => glossary.path))
  const excluded = exclude.map((rule) => globToRegExp(rule.pattern))
  const scannable = files.filter(
    (file) =>
      TEXT_FILE.test(file) &&
      !skipped.has(file) &&
      !excluded.some((pattern) => pattern.test(file)) &&
      existsSync(join(root, file)),
  )
  const hits = scannable.flatMap((file) => {
    const content = readFileSync(join(root, file), 'utf8')
    const line = (index) => content.slice(0, index).split(String.fromCharCode(10)).length
    return [...checkedTerms.values()]
      .filter((term) => inScope(term, file, glossaries) && !isExcepted(exceptions, file, term))
      .flatMap((term) => findHits(file, content, term, line))
  })
  hits.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line)
  return { problems, hits, scanned: scannable.length, checkedKeys: [...checkedTerms.keys()] }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = resolve(process.argv[2] ?? fileURLToPath(new URL('..', import.meta.url)))
  const result = checkVocabulary(root)
  const lines = [...result.problems, ...result.hits.map((hit) => hit.message)]
  if (lines.length) {
    process.stderr.write(`${lines.join('\n')}\n`)
    process.stderr.write(
      `${result.problems.length} configuration problems, ${result.hits.length} retired terms in ${new Set(result.hits.map((hit) => hit.file)).size} files.\n`,
    )
    process.exitCode = 1
  } else {
    process.stdout.write(
      `${result.scanned} files scanned; ${result.checkedKeys.length} avoided terms checked; no retired terms.\n`,
    )
  }
}
