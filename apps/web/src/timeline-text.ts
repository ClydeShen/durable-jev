import type { CheckStatus } from '@durable-jev/agent-api'
import { checkStatusLabels } from '@durable-jev/agent-client'
import type { TimelineEntry } from './api'
import { domainWords, eventSentence, judgeLabel, scopeName } from './labels'

const eventLabels: Record<string, string> = {
  'case.submitted': 'Order received',
  'rule.evaluated': 'Rule result',
  'result.invalidated': 'Result invalidated',
  'jev.completed': 'Judge answered',
  'human_task.opened': 'Task opened',
  'human_task.decided': 'Person acted',
  'human_task.closed': 'Task closed',
  'human_task.carried_forward': 'Task carried to new revision',
  'investigation.started': 'Investigation started',
  'investigation.tool_called': 'Helper looked something up',
  'investigation.proposed': 'Helper proposed',
  'investigation.escalated': 'Handed to a person',
  'investigation.stale': 'Proposal out of date',
}

/** Payload fields a person reads to judge what happened, with their names. */
const fieldLabels: Record<string, string> = {
  ruleId: 'Rule',
  scope: 'Scope',
  status: 'Status',
  previousStatus: 'Previous status',
  change: 'Change',
  caseRevision: 'Revision',
  judgement: 'Judgement',
  durationMs: 'Took',
  actor: 'By',
  incident: 'Incident',
  tool: 'Tool',
  args: 'Arguments',
  blocked: 'Blocked because',
  proposal: 'Proposal',
  rationale: 'Reasoning',
  checks: 'Rule pre-checks',
  escalation: 'Handed over because',
  decidedBy: 'Decided by',
  confirmedBy: 'Confirmed by',
  role: 'Role',
  id: 'Name',
  at: 'Time',
  type: 'Type',
  title: 'Title',
}

/** Identifiers and bookkeeping: kept for the record, shown small. */
export const technicalFields = new Set([
  'correlationId',
  'questionId',
  'promptVersion',
  'inputHash',
  'provider',
  'modelId',
  'usage',
  'humanTaskId',
  'investigationId',
])

export const taskStatusLabels: Record<string, string> = {
  OPEN: 'Open',
  COMPLETED: 'Completed',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
  EXPIRED: 'Expired',
  SUPERSEDED: 'Replaced by a new revision',
}

export const scopeText = (scope: unknown) => scopeName(scope)

const statusText = (status: unknown) => checkStatusLabels[status as CheckStatus] ?? String(status)

export function jevAnswer(judgement: unknown): string {
  const value = judgement as {
    choice?: string
    probability?: number
    probabilities?: Record<string, number>
    status?: string
    confidence?: number
  }
  if (value.choice)
    return `${value.choice} (confidence ${value.probabilities?.[value.choice] ?? '?'})`
  if (value.probability !== undefined) return `holds with confidence ${value.probability}`
  if (value.status) {
    return value.confidence !== undefined
      ? `${value.status} (confidence ${value.confidence})`
      : value.status
  }
  return 'answered'
}

/** What the investigator did with one tool call, in words: the sentence the agent recorded. */
export function toolCallText(tool: unknown, blocked?: unknown, activity?: unknown): string {
  if (blocked) return `The helper tried to call ${String(tool)} and was blocked: ${String(blocked)}`
  return typeof activity === 'string' ? activity : `The helper calls ${String(tool)}`
}

function judgementSummary(
  payload: Record<string, unknown>,
  titles: ReadonlyMap<string, string>,
): string {
  const provider = typeof payload.provider === 'string' ? payload.provider : undefined
  const by = provider ? ` (${judgeLabel(provider, 'Judge')})` : ''
  return `${payload.questionId} "${titles.get(String(payload.questionId)) ?? ''}": ${jevAnswer(payload.judgement)}${by}`
}

/** One line a person understands at a glance. */
export function summary(entry: TimelineEntry, titles: ReadonlyMap<string, string>): string {
  const payload = entry.payload
  const rule = `${payload.ruleId} "${titles.get(String(payload.ruleId)) ?? ''}"`
  switch (entry.eventName) {
    case 'case.submitted':
      return `Evaluation of revision r${payload.caseRevision} starts`
    case 'rule.evaluated':
      return `${rule} (${scopeText(payload.scope)}): ${statusText(payload.status)}`
    case 'result.invalidated':
      return `${rule} (${scopeText(payload.scope)}) must be decided again after ${payload.change}`
    case 'jev.completed':
      return judgementSummary(payload, titles)
    case 'human_task.decided': {
      const actor = payload.actor as { id?: string } | undefined
      return `${actor?.id ?? ''} ${taskStatusLabels[String(payload.status)] ?? payload.status} ${rule}`
    }
    case 'human_task.carried_forward':
      return `${rule}: its inputs did not change, so the task moves to r${payload.caseRevision} and can still be done`
    case 'human_task.opened':
    case 'human_task.closed':
      return `${rule}: ${taskStatusLabels[String(payload.status)] ?? payload.status}`
    case 'investigation.started':
      return eventSentence('investigation.started', payload) ?? ''
    case 'investigation.tool_called':
      return toolCallText(payload.tool, payload.blocked, payload.activity)
    case 'investigation.proposed':
      return eventSentence('investigation.proposed', payload) ?? ''
    case 'investigation.escalated':
      return String(payload.escalation)
    case 'investigation.confirmed':
    case 'investigation.rejected':
    case 'case.completed':
      return eventSentence(entry.eventName, payload) ?? ''
    default:
      return ''
  }
}

/** A payload field's name: the console's, else the domain's, else the field itself. */
export const fieldLabel = (name: string) =>
  fieldLabels[name] ?? domainWords.fieldLabels[name] ?? name

/** An event's name in the timeline. */
export const eventLabel = (type: string) =>
  domainWords.eventTexts[type]?.label ?? eventLabels[type] ?? type
