import { AgentApiError } from '@durable-jev/agent-client'
import { toast } from '@ui-sdk/react/toast'
import { useCallback, useState } from 'react'
import type { ActionExecutor, ActionResult } from './contracts'

function messageFromFailure(failure: unknown): { message: string; reason?: string } {
  if (failure instanceof AgentApiError) {
    return { message: failure.message, reason: failure.reason }
  }
  if (failure instanceof Error) {
    return { message: failure.message }
  }
  return { message: String(failure) }
}

export function useActionExecutor(onRefresh: () => Promise<unknown>): ActionExecutor {
  const [pending, setPending] = useState(false)
  const [lastError, setLastError] = useState<string>()
  const [lastSuccess, setLastSuccess] = useState<string>()

  const clearFeedback = useCallback(() => {
    setLastError(undefined)
    setLastSuccess(undefined)
  }, [])

  const run = useCallback(
    async <T>(work: () => Promise<T>, successMessage: string): Promise<ActionResult<T>> => {
      setPending(true)
      setLastError(undefined)
      setLastSuccess(undefined)
      try {
        const data = await work()
        setLastSuccess(successMessage)
        toast.success(successMessage)
        await onRefresh().catch(() => undefined)
        return { ok: true, data }
      } catch (failure: unknown) {
        const { message, reason } = messageFromFailure(failure)
        setLastError(message)
        toast.error(message)
        await onRefresh().catch(() => undefined)
        return { ok: false, message, reason }
      } finally {
        setPending(false)
      }
    },
    [onRefresh],
  )

  return { pending, lastError, lastSuccess, clearFeedback, run }
}
