import { execSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const tolerantLevels = new Set(['warn', 'info', 'on'])

export function tolerantRuleLevels(config, path = []) {
  if (typeof config === 'string') return tolerantLevels.has(config) ? [path.join('.')] : []
  if (config === null || typeof config !== 'object') return []
  if (typeof config.level === 'string') return tolerantRuleLevels(config.level, path)
  return Object.entries(config).flatMap(([key, value]) => tolerantRuleLevels(value, [...path, key]))
}

export function nonErrorDiagnostics(report) {
  return report.diagnostics
    .filter((diagnostic) => diagnostic.severity !== 'error')
    .map(
      (diagnostic) => `${diagnostic.location.path}: ${diagnostic.severity} ${diagnostic.category}`,
    )
}

function rulesOf(config) {
  const sections = [config.linter?.rules, ...(config.overrides ?? []).map((o) => o.linter?.rules)]
  return sections.filter(Boolean).flatMap((rules) => tolerantRuleLevels(rules))
}

function lintOutput() {
  try {
    return execSync('pnpm exec biome lint --reporter=json --max-diagnostics=none .', {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    })
  } catch (failure) {
    return failure.stdout
  }
}

function lintReport() {
  return JSON.parse(lintOutput())
}

function main() {
  const config = JSON.parse(readFileSync('biome.json', 'utf8'))
  const problems = [
    ...rulesOf(config).map((rule) => `biome.json: ${rule} is not off or error`),
    ...nonErrorDiagnostics(lintReport()),
  ]
  if (problems.length > 0) {
    console.error(problems.join('\n'))
    console.error('Every lint rule is off or error; make the rule an error or turn it off.')
    process.exit(1)
  }
  console.log('Every configured lint rule is off or error; no diagnostic below error.')
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main()
