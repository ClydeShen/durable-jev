export interface PollerListener<T> {
  onData(data: T): void
  onError(message: string): void
}

export interface Poller {
  refresh(): Promise<void>
  start(): () => void
}

export function createPoller<T>(
  load: () => Promise<T>,
  listener: PollerListener<T>,
  intervalMs = 2000,
): Poller {
  let activeEpoch = 0
  let latestRequest = 0

  const refresh = async (): Promise<void> => {
    const epoch = activeEpoch
    const seq = ++latestRequest
    try {
      const data = await load()
      if (epoch === activeEpoch && seq === latestRequest) listener.onData(data)
    } catch (failure) {
      if (epoch === activeEpoch && seq === latestRequest) listener.onError(String(failure))
    }
  }

  const start = (): (() => void) => {
    const runEpoch = ++activeEpoch
    void refresh()
    const timer = setInterval(() => {
      void refresh()
    }, intervalMs)
    return () => {
      if (activeEpoch === runEpoch) activeEpoch += 1
      clearInterval(timer)
    }
  }

  return { refresh, start }
}
