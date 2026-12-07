// Writes packages/agent-api/openapi.json, the OpenAPI 3.1 document generated from the package's
// endpoint declarations (run `pnpm build` first). The agent-api test fails when it is stale.
import { execFileSync } from 'node:child_process'
import { existsSync, writeFileSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const entry = `${root}packages/agent-api/dist/openapi.js`
const target = `${root}packages/agent-api/openapi.json`

if (!existsSync(entry)) {
  process.stderr.write('packages/agent-api/dist is missing; run pnpm build\n')
  process.exit(1)
}

const { openApiDocument } = await import(pathToFileURL(entry).href)
// Biome owns formatting, so the document passes `pnpm lint` as written.
const formatted = execFileSync(
  process.execPath,
  [`${root}node_modules/@biomejs/biome/bin/biome`, 'format', '--stdin-file-path=openapi.json'],
  { cwd: root, encoding: 'utf8', input: JSON.stringify(openApiDocument(), null, 2) },
)
writeFileSync(target, formatted.replaceAll('\r\n', '\n'))
