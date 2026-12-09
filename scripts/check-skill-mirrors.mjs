import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const projectSkills = ['carryon']
const shared = '.agents/skills'
const claude = '.claude/skills'

const filesOf = (dir) =>
  readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) =>
      join(entry.parentPath, entry.name)
        .slice(dir.length + 1)
        .replaceAll('\\', '/'),
    )
    .sort()

function differences(skill) {
  const source = join(shared, skill)
  const mirror = join(claude, skill)
  const names = [...new Set([...filesOf(source), ...filesOf(mirror)])]
  return names.filter((name) => {
    try {
      return !readFileSync(join(source, name)).equals(readFileSync(join(mirror, name)))
    } catch {
      return true
    }
  })
}

const problems = projectSkills.flatMap((skill) =>
  differences(skill).map((name) => `${claude}/${skill}/${name} differs from ${shared}/${skill}`),
)
if (problems.length > 0) {
  console.error(problems.join('\n'))
  console.error(`Edit ${shared}/<skill> and copy it to ${claude}/<skill>.`)
  process.exit(1)
}
console.log(`${projectSkills.length} project skill mirrored identically.`)
