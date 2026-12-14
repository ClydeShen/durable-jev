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
  let stopped = false

  const refresh = async (): Promise<void> => {
    try {
      const data = await load()
      if (!stopped) listener.onData(data)
    } catch (failure) {
      if (!stopped) listener.onError(String(failure))
    }
  }

  const start = (): (() => void) => {
    stopped = false
    void refresh()
    const timer = setInterval(() => {
      void refresh()
    }, intervalMs)
    return () => {
      stopped = true
      clearInterval(timer)
    }
  }

  return { refresh, start }
}
