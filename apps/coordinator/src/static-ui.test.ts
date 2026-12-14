import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import type { Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Router } from 'express'
import { afterEach, describe, expect, it } from 'vitest'
import { serveStaticUi } from './static-ui.js'

function closeServer(server: Server): Promise<void> {
  return new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()))
  })
}

describe('serveStaticUi', () => {
  const servers: Server[] = []
  const tempDirs: string[] = []

  afterEach(async () => {
    for (const server of servers.splice(0)) await closeServer(server)
    for (const dir of tempDirs.splice(0)) rmSync(dir, { recursive: true, force: true })
  })

  it('returns undefined without listening when distDir is unset or missing', async () => {
    const apiRouter = Router()
    expect(
      await serveStaticUi({ name: 'test-ui', distDir: undefined, apiRouter, port: 0 }),
    ).toBeUndefined()
    expect(
      await serveStaticUi({
        name: 'test-ui',
        distDir: join(tmpdir(), 'non-existent-static-ui-dir'),
        apiRouter,
        port: 0,
      }),
    ).toBeUndefined()
  })

  it('serves static HTML on / and SPA routes plus JSON on /api/cases', async () => {
    const distDir = mkdtempSync(join(tmpdir(), 'static-ui-'))
    tempDirs.push(distDir)
    writeFileSync(join(distDir, 'index.html'), '<!doctype html><html><body>domain ui</body></html>')

    const apiRouter = Router()
    apiRouter.get('/cases', (_request, response) => {
      response.json([{ caseId: 'CASE-001' }])
    })

    const server = await serveStaticUi({ name: 'test-ui', distDir, apiRouter, port: 0 })
    expect(server).toBeDefined()
    if (!server) return
    servers.push(server)

    const { port } = server.address() as AddressInfo
    const base = `http://127.0.0.1:${port}`

    const rootResponse = await fetch(`${base}/`)
    expect(rootResponse.status).toBe(200)
    expect(rootResponse.headers.get('content-type')).toContain('text/html')
    expect(await rootResponse.text()).toContain('domain ui')

    const spaResponse = await fetch(`${base}/orders/CASE-001`)
    expect(spaResponse.status).toBe(200)
    expect(await spaResponse.text()).toContain('domain ui')

    const apiResponse = await fetch(`${base}/api/cases`)
    expect(apiResponse.status).toBe(200)
    expect(await apiResponse.json()).toEqual([{ caseId: 'CASE-001' }])
  })
})
