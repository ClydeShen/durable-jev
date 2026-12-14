import { afterEach, describe, expect, it, vi } from 'vitest'
import { actorHeaders, createAgentClient } from './client.js'
import { AgentApiError, resolveRefusalMessage } from './errors.js'
import { defaultRefusalMessages } from './labels.js'
import { createPoller } from './polling.js'

describe('actorHeaders', () => {
  it('maps an actor to demo headers', () => {
    expect(actorHeaders({ id: 'alice', role: 'complianceReviewer' })).toEqual({
      'x-demo-role': 'complianceReviewer',
      'x-demo-user': 'alice',
    })
  })
})

describe('resolveRefusalMessage', () => {
  it('follows precedence: domain refusalTexts -> server message -> client fallback -> error -> statusText', () => {
    expect(
      resolveRefusalMessage({
        reason: 'UNAUTHORIZED',
        serverMessage: 'You need the Reviewer role to work on this task.',
        error: 'Forbidden',
        statusText: 'Forbidden',
        domainRefusalTexts: { UNAUTHORIZED: 'Domain override text' },
      }),
    ).toBe('Domain override text')

    expect(
      resolveRefusalMessage({
        reason: 'UNAUTHORIZED',
        serverMessage: 'You need the Reviewer role to work on this task.',
        error: 'Forbidden',
        statusText: 'Forbidden',
        domainRefusalTexts: {},
      }),
    ).toBe('You need the Reviewer role to work on this task.')

    expect(
      resolveRefusalMessage({
        reason: 'UNAUTHORIZED',
        error: 'Forbidden',
        statusText: 'Forbidden',
      }),
    ).toBe(defaultRefusalMessages.UNAUTHORIZED)

    expect(
      resolveRefusalMessage({
        reason: 'UNKNOWN_REASON',
        error: 'Bad request body',
        statusText: 'Bad Request',
      }),
    ).toBe('Bad request body')

    expect(
      resolveRefusalMessage({
        statusText: 'Service Unavailable',
      }),
    ).toBe('Service Unavailable')
  })
})

describe('createAgentClient', () => {
  const originalFetch = globalThis.fetch

  afterEach(() => {
    globalThis.fetch = originalFetch
  })

  it('sends actor headers and parses JSON responses', async () => {
    const calls: { url: string; init?: RequestInit }[] = []
    globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
      calls.push({ url: String(input), init })
      return new Response(JSON.stringify({ ok: true }), { status: 200 })
    }) as typeof fetch

    const client = createAgentClient({ baseUrl: 'http://localhost:4100/api/' })
    await client.decide(
      'HT-1',
      { type: 'approve', comment: 'looks fine' },
      { id: 'alice', role: 'complianceReviewer' },
    )
    expect(calls).toHaveLength(1)
    expect(calls[0]?.url).toBe('http://localhost:4100/api/tasks/HT-1/decision')
    expect(calls[0]?.init?.method).toBe('POST')
    expect(calls[0]?.init?.headers).toEqual({
      'content-type': 'application/json',
      'x-demo-role': 'complianceReviewer',
      'x-demo-user': 'alice',
    })
  })

  it('throws AgentApiError using domain refusal text before server message', async () => {
    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify({
          error: 'Conflict',
          reason: 'UNAUTHORIZED',
          message: 'You need the Reviewer role to work on this task.',
        }),
        { status: 403, statusText: 'Forbidden' },
      )) as typeof fetch

    const client = createAgentClient({
      getRefusalTexts: () => ({ UNAUTHORIZED: 'Custom domain refusal' }),
    })
    await expect(client.complete('CASE-1', { id: 'bob', role: 'planner' })).rejects.toThrowError(
      AgentApiError,
    )

    try {
      await client.complete('CASE-1', { id: 'bob', role: 'planner' })
    } catch (failure) {
      expect(failure).toBeInstanceOf(AgentApiError)
      const error = failure as AgentApiError
      expect(error.status).toBe(403)
      expect(error.reason).toBe('UNAUTHORIZED')
      expect(error.serverMessage).toBe('You need the Reviewer role to work on this task.')
      expect(error.message).toBe('Custom domain refusal')
    }
  })

  it('surfaces server message when domain refusalTexts has no override', async () => {
    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify({
          error: 'Forbidden',
          reason: 'UNAUTHORIZED',
          message: 'You need the Reviewer role to work on this task.',
        }),
        { status: 403, statusText: 'Forbidden' },
      )) as typeof fetch

    const client = createAgentClient()
    await expect(client.complete('CASE-1', { id: 'bob', role: 'planner' })).rejects.toMatchObject({
      name: 'AgentApiError',
      status: 403,
      reason: 'UNAUTHORIZED',
      message: 'You need the Reviewer role to work on this task.',
    })
  })
})

describe('createPoller', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('loads immediately on start, polls on interval, and stops cleanly', async () => {
    vi.useFakeTimers()
    const received: number[] = []
    const errors: string[] = []
    let count = 0
    const poller = createPoller(
      async () => {
        count += 1
        if (count === 2) throw new Error('offline')
        return count
      },
      {
        onData: (value) => received.push(value),
        onError: (message) => errors.push(message),
      },
      500,
    )

    const stop = poller.start()
    await vi.advanceTimersByTimeAsync(0)
    expect(received).toEqual([1])

    await vi.advanceTimersByTimeAsync(500)
    expect(errors).toEqual(['Error: offline'])

    await vi.advanceTimersByTimeAsync(500)
    expect(received).toEqual([1, 3])

    stop()
    await vi.advanceTimersByTimeAsync(1000)
    expect(received).toEqual([1, 3])
  })
})
