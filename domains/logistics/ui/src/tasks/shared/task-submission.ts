import type { Actor, DomainView, HumanTask, TaskDecision } from '@durable-jev/agent-api'
import type { ActionExecutor, ActionResult, AgentClient } from '../../contracts'

export function resolveActor(actor: Actor | undefined, task: HumanTask, domain: DomainView): Actor {
  if (actor) return actor
  return {
    role: task.requiredRole,
    id: domain.operators.byRole[task.requiredRole] ?? task.requiredRole,
  }
}

export function buildApprovalDecision(type: 'approve' | 'reject', comment: string): TaskDecision {
  const trimmed = comment.trim()
  return trimmed.length > 0 ? { type, comment: trimmed } : { type }
}

export function buildOperationDecision(fields: Readonly<Record<string, string>>): TaskDecision {
  const normalized: Record<string, string> = {}
  for (const [key, raw] of Object.entries(fields)) {
    const trimmed = raw.trim()
    if (trimmed.length > 0) normalized[key] = trimmed
  }
  return {
    type: 'complete',
    fields: normalized,
    evidenceRefs: Object.values(normalized),
  }
}

export function formatCelsiusPreview(raw: string): string | undefined {
  const trimmed = raw.trim()
  if (trimmed.length === 0) return undefined
  const parsed = Number(trimmed)
  if (!Number.isFinite(parsed)) return undefined
  return `${(parsed / 10).toFixed(1)} °C`
}

export function submitTaskDecision(input: {
  client: AgentClient
  executor: ActionExecutor
  task: HumanTask
  actor: Actor
  decision: TaskDecision
  successMessage: string
}): Promise<ActionResult<unknown>> {
  const { client, executor, task, actor, decision, successMessage } = input
  return executor.run(() => client.decide(task.humanTaskId, decision, actor), successMessage)
}
