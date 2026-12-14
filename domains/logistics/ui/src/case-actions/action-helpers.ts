import type { Actor, DomainView } from '@durable-jev/agent-api'
import { toastOf } from '@durable-jev/agent-client'
import type { ActionExecutor, AgentClient } from '../contracts'

export interface CaseActionContext {
  actor: Actor
  domain: DomainView
  executor: ActionExecutor
  client: AgentClient
}

export function submitCompletion(caseId: string, ctx: CaseActionContext) {
  const successToast = toastOf(ctx.domain.eventTexts, 'case.completed', 'Completed')
  return ctx.executor.run(() => ctx.client.complete(caseId, ctx.actor), successToast)
}

export function submitProposalDecision(
  investigationId: string,
  type: 'confirm' | 'reject',
  ctx: CaseActionContext,
) {
  const fallback = type === 'confirm' ? 'Proposal confirmed' : 'Proposal rejected'
  const eventKey = type === 'confirm' ? 'investigation.confirmed' : 'investigation.rejected'
  const toast = toastOf(ctx.domain.eventTexts, eventKey, fallback)
  return ctx.executor.run(() => ctx.client.decideProposal(investigationId, type, ctx.actor), toast)
}

export function submitRevision(
  caseId: string,
  index: number,
  ctx: Pick<CaseActionContext, 'executor' | 'client'>,
) {
  return ctx.executor.run(
    () => ctx.client.revise(caseId, index),
    'Change applied and evaluated again',
  )
}

export function submitIncident(
  caseId: string,
  index: number,
  ctx: Pick<CaseActionContext, 'domain' | 'executor' | 'client'>,
) {
  const incidentToast = toastOf(
    ctx.domain.eventTexts,
    'investigation.started',
    'The agent was notified; it is investigating',
  )
  return ctx.executor.run(() => ctx.client.reportIncident(caseId, index), incidentToast)
}
