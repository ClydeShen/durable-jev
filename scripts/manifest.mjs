// Delivery-agent progress manifest: an append-only, git-ignored JSONL log in .harness/.
//   node scripts/manifest.mjs add <by> <task> <status> <note> [ref]   append one record
//   node scripts/manifest.mjs                                          latest status per task
import { appendFileSync, existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const file =
  process.env.MANIFEST_PATH ?? fileURLToPath(new URL('../.harness/manifest.jsonl', import.meta.url))
const statuses = ['started', 'progress', 'done', 'blocked', 'failed']
const [command, ...args] = process.argv.slice(2)

if (command === 'add') {
  const [by, task, status, note, ref] = args
  const problem = [
    [!by || !task || !note, 'usage: add <by> <task> <status> <note> [ref]'],
    [!statuses.includes(status), `status must be one of ${statuses.join(', ')}; got "${status}"`],
    [note?.length > 200, `note is ${note?.length} characters; the limit is 200`],
  ].find(([failed]) => failed)?.[1]
  if (problem) {
    console.error(problem)
    process.exit(1)
  }
  const record = { at: new Date().toISOString(), by, task, status, note, ...(ref ? { ref } : {}) }
  appendFileSync(file, `${JSON.stringify(record)}\n`)
} else if (command === undefined) {
  const lines = existsSync(file) ? readFileSync(file, 'utf8').split(/\r?\n/) : []
  const latest = new Map()
  lines.forEach((line, index) => {
    if (!line.trim()) return
    try {
      const record = JSON.parse(line)
      if (!record.task || !statuses.includes(record.status))
        throw new Error('missing task or status')
      latest.set(record.task, record)
    } catch {
      console.error(`skipped line ${index + 1}: not a valid record`)
    }
  })
  if (latest.size === 0) console.log('No records.')
  for (const r of [...latest.values()].sort((a, b) => String(a.at).localeCompare(String(b.at)))) {
    const flag = r.status === 'blocked' || r.status === 'failed' ? '!' : ' '
    console.log(
      `${flag} ${r.task}  ${r.status}  ${r.by ?? '?'}  ${r.at ?? '?'}  ${r.note ?? ''}${r.ref ? `  (${r.ref})` : ''}`,
    )
  }
} else {
  console.error('usage: manifest.mjs [add <by> <task> <status> <note> [ref]]')
  process.exit(1)
}
