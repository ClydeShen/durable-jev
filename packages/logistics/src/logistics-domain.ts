import { readFileSync } from 'node:fs'

/**
 * The logistics domain's identity as agents and Agent Cards report it. Until logistics is a
 * `defineDomain` package, its version is this package's version, read from the `package.json`
 * beside `src` and `dist`.
 */
export const logisticsDomain: { id: 'logistics'; version: string } = {
  id: 'logistics',
  version: (
    JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as {
      version: string
    }
  ).version,
}
