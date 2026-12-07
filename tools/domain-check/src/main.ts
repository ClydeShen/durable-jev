import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { checkDomain, formatReport } from './check-domain.js'

const domainsDirectory = fileURLToPath(new URL('../../../domains', import.meta.url))

/** The ids of the folders under `domains/` that hold a package. */
function domainIds(): string[] {
  if (!existsSync(domainsDirectory)) return []
  return readdirSync(domainsDirectory, { withFileTypes: true })
    .filter(
      (entry) =>
        entry.isDirectory() && existsSync(join(domainsDirectory, entry.name, 'package.json')),
    )
    .map((entry) => entry.name)
    .sort()
}

async function main(argument: string | undefined): Promise<number> {
  if (!argument) {
    console.error('usage: pnpm domain:check <domain-id> | --all')
    return 1
  }
  const ids = argument === '--all' ? domainIds() : [argument]
  if (argument === '--all' && ids.length === 0) {
    console.log('no domains under domains/ with a package.json; nothing to check')
    return 0
  }
  let code = 0
  for (const id of ids) {
    const directory = join(domainsDirectory, id)
    if (!existsSync(join(directory, 'package.json'))) {
      const known = domainIds()
      console.error(
        `domain ${id}: no folder domains/${id} with a package.json (domains: ${known.join(', ') || 'none'})\nexit code 1`,
      )
      code = 1
      continue
    }
    const report = await checkDomain(directory)
    console.log(formatReport(report))
    if (!report.ok) code = 1
  }
  return code
}

process.exitCode = await main(process.argv[2])
