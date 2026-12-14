import type { HumanTask } from '@durable-jev/agent-api'
import { AgentApiError } from '@durable-jev/agent-client'
import { type Actor, api, type Investigation, type TaskDecision } from './api'
import { toastOf } from './labels'

/**
 * What the presenter can do, each reporting its outcome in a message and refreshing the page's
 * data afterwards.
 */
export function useActions(
  actor: Actor,
  onMessage: (message: string) => void,
  refresh: () => Promise<unknown>,
) {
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
    submitEntry: (sampleId: string, entry: object, onCreated: (caseId: string) => void) =>
      report(
        async () => onCreated((await api.submitEntry(sampleId, entry)).caseId),
        'Order submitted; every agent is evaluating it from the start',
      ),
    decide: (task: HumanTask, decision: TaskDecision) =>
      report(() => api.decide(task.humanTaskId, decision, actor), `${task.ruleId} submitted`),
    complete: (caseId: string) =>
      report(() => api.complete(caseId, actor), toastOf('case.completed', 'Completed')),
    revise: (caseId: string, index: number) =>
      report(() => api.revise(caseId, index), 'Change applied and evaluated again'),
    reportIncident: (caseId: string, index: number) =>
      report(
        () => api.reportIncident(caseId, index),
        toastOf('investigation.started', 'The agent was notified; it is investigating'),
      ),
    decideProposal: (investigation: Investigation, type: 'confirm' | 'reject') =>
      report(
        () => api.decideProposal(investigation.investigationId, type, actor),
        toastOf(
          `investigation.${type === 'confirm' ? 'confirmed' : 'rejected'}`,
          'Decision recorded',
        ),
      ),
    controlService: (agentId: string, verb: 'crash' | 'start') =>
      report(
        () => api.controlService(agentId, verb),
        verb === 'crash' ? `${agentId} stopped` : `${agentId} restarting`,
      ),
  }
}
