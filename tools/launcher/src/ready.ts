import { spawn } from 'node:child_process'
import type { DomainUiUrl } from './services.js'

async function isEndpointReady(targetUrl: string): Promise<boolean> {
  const [rootResponse, casesResponse] = await Promise.all([
    fetch(`${targetUrl}/`),
    fetch(`${targetUrl}/api/cases`),
  ])
  if (!rootResponse.ok || !casesResponse.ok) return false
  const cases = (await casesResponse.json()) as unknown[]
  return cases.length > 0
}

/** Resolves once the console answers with the demo cases, so the URL is printed when it works. */
export async function waitUntilReady(
  url: string,
  domainUis: readonly DomainUiUrl[] = [],
  timeoutMs = 60_000,
): Promise<boolean> {
  const urls = [url, ...domainUis.map((entry) => entry.url)]
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    try {
      const ready = await Promise.all(urls.map(isEndpointReady))
      if (ready.every(Boolean)) return true
    } catch {
      // Not listening yet.
    }
    await new Promise((resolve) => setTimeout(resolve, 500))
  }
  return false
}

const colour = process.stdout.isTTY && !process.env.NO_COLOR
const paint = (code: string, text: string) => (colour ? `\u001b[${code}m${text}\u001b[0m` : text)

/** The line a presenter looks for in the log: where the demo is and how it runs. */
export function readyBanner(
  url: string,
  modelMode: string,
  domainUis: readonly DomainUiUrl[] = [],
): string {
  const domainLines = domainUis.map(
    ({ domainId, url: uiUrl }) => `  ➜  ${domainId}: ${paint('1;36', uiUrl)}`,
  )
  return [
    '',
    paint('1;32', '  ✔ Durable Jev demo is ready'),
    '',
    `  ➜  Console ${paint('1;36', url)}`,
    ...domainLines,
    `     Model   ${modelMode}`,
    `     Stop    Ctrl+C`,
    '',
    '',
  ].join('\n')
}

/** Opens the console in the default browser; OPEN_BROWSER=false turns this off. */
export function openBrowser(url: string): void {
  if (process.env.OPEN_BROWSER === 'false') return
  const [command, args] =
    process.platform === 'win32'
      ? ['cmd', ['/c', 'start', '', url]]
      : [process.platform === 'darwin' ? 'open' : 'xdg-open', [url]]
  const child = spawn(command, args, { stdio: 'ignore', detached: true })
  // Without a browser (a server, a container) the URL in the banner is enough.
  child.on('error', () => undefined)
  child.unref()
}
