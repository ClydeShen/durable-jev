import { createPoller } from '@durable-jev/agent-client'
import { useCallback, useEffect, useMemo, useState } from 'react'

export function usePolling<T>(load: () => Promise<T>, intervalMs = 2000) {
  const [data, setData] = useState<T>()
  const [error, setError] = useState<string>()
  const poller = useMemo(
    () =>
      createPoller(
        load,
        {
          onData: (next) => {
            setData(next)
            setError(undefined)
          },
          onError: setError,
        },
        intervalMs,
      ),
    [load, intervalMs],
  )
  useEffect(() => poller.start(), [poller])
  const refresh = useCallback(() => poller.refresh(), [poller])
  return { data, error, refresh }
}
