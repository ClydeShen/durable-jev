import type { CaseDetail, CaseSummary, HumanTask, Role, RuleInfo } from '@durable-jev/agent-api'
import { createPoller } from '@durable-jev/agent-client'
import { useCallback, useEffect, useMemo, useState } from 'react'
import type { AgentClient } from './contracts'

export interface QueryResult<T> {
  readonly data: T | undefined
  readonly loading: boolean
  readonly error: string | undefined
  refresh(): Promise<void>
}

function usePolledQuery<T>(
  load: () => Promise<T>,
  enabled: boolean,
  intervalMs = 2000,
): QueryResult<T> {
  const [data, setData] = useState<T>()
  const [loading, setLoading] = useState(enabled)
  const [error, setError] = useState<string>()

  const poller = useMemo(
    () =>
      createPoller(
        load,
        {
          onData: (next) => {
            setData(next)
            setLoading(false)
            setError(undefined)
          },
          onError: (message) => {
            setLoading(false)
            setError(message)
          },
        },
        intervalMs,
      ),
    [load, intervalMs],
  )

  useEffect(() => {
    if (!enabled) {
      setData(undefined)
      setLoading(false)
      setError(undefined)
      return undefined
    }
    setLoading(true)
    return poller.start()
  }, [enabled, poller])

  const refresh = useCallback(() => {
    if (!enabled) return Promise.resolve()
    return poller.refresh()
  }, [enabled, poller])

  return { data, loading, error, refresh }
}

export function useCases(client: AgentClient): QueryResult<CaseSummary[]> {
  const load = useCallback(() => client.cases(), [client])
  return usePolledQuery(load, true)
}

export function useCaseDetail(
  client: AgentClient,
  caseId: string | undefined,
): QueryResult<CaseDetail> {
  const load = useCallback(
    () => (caseId ? client.caseDetail(caseId) : Promise.reject(new Error('No case selected'))),
    [client, caseId],
  )
  return usePolledQuery(load, Boolean(caseId))
}

export function useRoleTasks(
  client: AgentClient,
  role: Role | undefined,
): QueryResult<HumanTask[]> {
  const load = useCallback(() => (role ? client.tasks(role) : Promise.resolve([])), [client, role])
  return usePolledQuery(load, Boolean(role))
}

export function useRules(client: AgentClient): {
  readonly data: readonly RuleInfo[]
  readonly loading: boolean
  readonly error: string | undefined
} {
  const [data, setData] = useState<readonly RuleInfo[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string>()

  useEffect(() => {
    let active = true
    void client
      .rules()
      .then((response) => {
        if (!active) return
        setData(response.rules)
        setError(undefined)
      })
      .catch((failure: unknown) => {
        if (!active) return
        setError(failure instanceof Error ? failure.message : String(failure))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [client])

  return { data, loading, error }
}
