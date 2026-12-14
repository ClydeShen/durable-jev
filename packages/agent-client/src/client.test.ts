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

  it('handles non-JSON error responses, empty serverMessage, and baseUrl without trailing slash', async () => {
    const urls: string[] = []
    globalThis.fetch = (async (input: string | URL | Request) => {
      urls.push(String(input))
      if (urls.length === 1) {
        return new Response('<html><body>502 Bad Gateway</body></html>', {
          status: 502,
          statusText: 'Bad Gateway',
          headers: { 'content-type': 'text/html' },
        })
      }
      return new Response(
        JSON.stringify({
          error: 'Forbidden',
          reason: 'UNAUTHORIZED',
          message: '',
        }),
        { status: 403, statusText: 'Forbidden' },
      )
    }) as typeof fetch

    const client = createAgentClient({ baseUrl: 'http://localhost:4100/api' })
    await expect(client.cases()).rejects.toMatchObject({
      name: 'AgentApiError',
      status: 502,
      reason: undefined,
      serverMessage: undefined,
      message: 'Bad Gateway',
    })
    await expect(client.tasks()).rejects.toMatchObject({
      name: 'AgentApiError',
      status: 403,
      reason: 'UNAUTHORIZED',
      message: defaultRefusalMessages.UNAUTHORIZED,
    })
    expect(urls).toEqual(['http://localhost:4100/api/cases', 'http://localhost:4100/api/tasks'])
  })

  it('falls back to HTTP status when statusText is empty and body is not JSON', async () => {
    globalThis.fetch = (async () =>
      new Response('<html><body>502</body></html>', {
        status: 502,
        statusText: '',
        headers: { 'content-type': 'text/html' },
      })) as typeof fetch

    const client = createAgentClient({ baseUrl: 'http://localhost:4100/api' })
    await expect(client.cases()).rejects.toMatchObject({
      name: 'AgentApiError',
      status: 502,
      message: 'HTTP 502',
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

  it('suppresses stale onData and onError when stopped while load is in flight', async () => {
    let resolveLoad!: (value: number) => void
    const received: number[] = []
    const errors: string[] = []
    const poller = createPoller(
      () =>
        new Promise<number>((resolve) => {
          resolveLoad = resolve
        }),
      {
        onData: (value) => received.push(value),
        onError: (message) => errors.push(message),
      },
      5000,
    )

    const stopSuccess = poller.start()
    stopSuccess()
    resolveLoad(42)
    await Promise.resolve()
    expect(received).toEqual([])
    expect(errors).toEqual([])

    let rejectLoad!: (reason?: unknown) => void
    const failingPoller = createPoller(
      () =>
        new Promise<number>((_resolve, reject) => {
          rejectLoad = reject
        }),
      {
        onData: (value) => received.push(value),
        onError: (message) => errors.push(message),
      },
      5000,
    )

    const stopFailure = failingPoller.start()
    stopFailure()
    rejectLoad(new Error('late failure'))
    await Promise.resolve()
    expect(received).toEqual([])
    expect(errors).toEqual([])
  })

  it('recovers cleanly on subsequent refresh after a rejected refresh', async () => {
    let shouldFail = true
    const received: number[] = []
    const errors: string[] = []
    const poller = createPoller(
      async () => {
        if (shouldFail) throw new Error('temporary outage')
        return 7
      },
      {
        onData: (value) => received.push(value),
        onError: (message) => errors.push(message),
      },
    )

    await expect(poller.refresh()).resolves.toBeUndefined()
    expect(errors).toEqual(['Error: temporary outage'])
    expect(received).toEqual([])

    shouldFail = false
    await expect(poller.refresh()).resolves.toBeUndefined()
    expect(received).toEqual([7])
  })

  it('ignores stale resolution from a stopped StrictMode run after restart', async () => {
    const resolvers: ((value: string) => void)[] = []
    const received: string[] = []
    const errors: string[] = []
    const poller = createPoller(
      () =>
        new Promise<string>((resolve) => {
          resolvers.push(resolve)
        }),
      {
        onData: (value) => received.push(value),
        onError: (message) => errors.push(message),
      },
      5000,
    )

    const stop1 = poller.start()
    stop1()
    const stop2 = poller.start()

    expect(resolvers).toHaveLength(2)
    resolvers[1]?.('fresh-2')
    await Promise.resolve()
    resolvers[0]?.('stale-1')
    await Promise.resolve()

    expect(received).toEqual(['fresh-2'])
    expect(errors).toEqual([])
    stop2()
  })

  it('keeps only the newest response when overlapping refresh calls resolve out of order', async () => {
    const resolvers: ((value: string) => void)[] = []
    const received: string[] = []
    const errors: string[] = []
    const poller = createPoller(
      () =>
        new Promise<string>((resolve) => {
          resolvers.push(resolve)
        }),
      {
        onData: (value) => received.push(value),
        onError: (message) => errors.push(message),
      },
      5000,
    )

    const first = poller.refresh()
    const second = poller.refresh()

    expect(resolvers).toHaveLength(2)
    resolvers[1]?.('second-fast')
    await second
    resolvers[0]?.('first-slow')
    await first

    expect(received).toEqual(['second-fast'])
    expect(errors).toEqual([])
  })
})
