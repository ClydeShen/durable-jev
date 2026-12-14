import { AgentApiError } from '@durable-jev/agent-client'
import { api } from './api'

export function useActions(onMessage: (message: string) => void, refresh: () => Promise<unknown>) {
  const report = async (work: () => Promise<unknown>, success: string) => {
    try {
      await work()
      onMessage(success)
    } catch (failure) {
      onMessage(
        failure instanceof AgentApiError || failure instanceof Error
          ? failure.message
          : String(failure),
      )
    }
    await refresh()
  }
  return {
    reset: () => report(() => api.reset(), 'Demo data reset'),
    resetCase: (caseId: string, onReset: (caseId: string) => void) =>
      report(async () => {
        await api.resetCase(caseId)
        onReset(caseId)
      }, `${caseId} starts over`),
    controlService: (agentId: string, verb: 'crash' | 'start') =>
      report(
        () => api.controlService(agentId, verb),
        verb === 'crash' ? `${agentId} stopped` : `${agentId} restarting`,
      ),
  }
}
