import type { Server } from 'node:http'
import { type Role, roleSchema } from '@durable-jev/contracts'
import express, { type ErrorRequestHandler, type Express } from 'express'
import { type Logger, pino } from 'pino'
import { ZodError } from 'zod'

export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message)
    this.name = 'HttpError'
  }
}

export interface Actor {
  id: string
  role: Role
}

/** The part of a request an identity provider reads. Express's `Request` satisfies it. */
export interface IdentitySource {
  header(name: string): string | undefined
}

/**
 * Identity port: turns a request into the `Actor` who made it, or throws `HttpError(401)` when
 * the request carries no valid identity. It decides who the actor is and which role they claim;
 * what the role may do stays with the rule core's human gates. Adapter: {@link demoHeaderIdentity}.
 */
export interface IdentityProvider {
  actorOf(request: IdentitySource): Actor
}

/**
 * The demo adapter: the role is the `x-demo-role` header (401 when missing or not a role) and the
 * id is `x-demo-user`, or `demo-<role>` when absent. It trusts the header; use it only in demos.
 */
export const demoHeaderIdentity: IdentityProvider = { actorOf }

export function actorOf(request: IdentitySource): Actor {
  const role = roleSchema.safeParse(request.header('x-demo-role'))
  if (!role.success) throw new HttpError(401, 'x-demo-role must name a demo role')
  return { id: request.header('x-demo-user') ?? `demo-${role.data}`, role: role.data }
}

const errorHandler =
  (logger: Logger): ErrorRequestHandler =>
  (error, _request, response, _next) => {
    if (error instanceof HttpError) {
      response.status(error.status).json({ error: error.message })
      return
    }
    if (error instanceof ZodError) {
      response.status(400).json({ error: 'invalid request', issues: error.issues })
      return
    }
    logger.error({ err: error }, 'request failed')
    response.status(500).json({ error: String(error) })
  }

export interface Service {
  app: Express
  logger: Logger
  listen(port: number): Promise<Server>
}

export function createService(name: string): Service {
  const logger = pino({ name })
  const app = express()
  app.use(express.json({ limit: '1mb' }))
  app.get('/health', (_request, response) => {
    response.json({ service: name, status: 'up' })
  })
  return {
    app,
    logger,
    listen: (port) =>
      new Promise((resolve) => {
        app.use(errorHandler(logger))
        const server = app.listen(port, () => {
          logger.info({ port }, `${name} listening`)
          resolve(server)
        })
      }),
  }
}
