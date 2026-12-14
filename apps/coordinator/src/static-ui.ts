import { existsSync } from 'node:fs'
import type { Server } from 'node:http'
import { join } from 'node:path'
import { createService } from '@durable-jev/service-kit'
import express, { type Express, type Router } from 'express'

interface StaticUiOptions {
  name: string
  distDir: string | undefined
  apiRouter: Router
  port: number
}

export function mountStaticUi(app: Express, distDir: string | undefined): boolean {
  if (!distDir || !existsSync(distDir)) return false
  app.use(express.static(distDir))
  app.get('/{*path}', (request, response) => {
    if (request.path === '/api' || request.path.startsWith('/api/')) {
      response.status(404).json({ error: 'not found' })
      return
    }
    response.sendFile(join(distDir, 'index.html'))
  })
  return true
}

export async function serveStaticUi({
  name,
  distDir,
  apiRouter,
  port,
}: StaticUiOptions): Promise<Server | undefined> {
  if (!distDir || !existsSync(distDir)) return undefined
  const service = createService(name)
  service.app.use('/api', apiRouter)
  mountStaticUi(service.app, distDir)
  return service.listen(port)
}
