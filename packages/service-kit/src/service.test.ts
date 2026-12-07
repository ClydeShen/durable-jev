import { describe, expect, it } from 'vitest'
import { type Actor, demoHeaderIdentity, HttpError, type IdentitySource } from './index.js'

const requestWith = (headers: Record<string, string | undefined>): IdentitySource => ({
  header: (name: string) => headers[name],
})

describe('demoHeaderIdentity', () => {
  it('reads the role and user from the demo headers', () => {
    const actor: Actor = demoHeaderIdentity.actorOf(
      requestWith({ 'x-demo-role': 'dispatcher', 'x-demo-user': 'ana' }),
    )
    expect(actor).toEqual({ id: 'ana', role: 'dispatcher' })
  })

  it('names the actor after the role when no user is given', () => {
    expect(demoHeaderIdentity.actorOf(requestWith({ 'x-demo-role': 'dispatcher' }))).toEqual({
      id: 'demo-dispatcher',
      role: 'dispatcher',
    })
  })

  it.each([{}, { 'x-demo-role': 'Not A Role' }])('answers 401 for %j', (headers) => {
    try {
      demoHeaderIdentity.actorOf(requestWith(headers))
      expect.unreachable()
    } catch (error) {
      expect(error).toBeInstanceOf(HttpError)
      expect((error as HttpError).status).toBe(401)
    }
  })
})
