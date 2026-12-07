import type {
  A2aAgentCard,
  Actor,
  AgentStatus,
  CaseDetail as ApiCaseDetail,
  CaseSummary as ApiCaseSummary,
  Investigation as ApiInvestigation,
  EntryForm,
  ErrorBody,
  HumanTask,
  IncidentReported,
  NewEntry,
  PolicyText,
  Role,
  RuleCheck,
  RuleInfo,
  TaskDecision,
  TaskDecisionAccepted,
  TimelineEntry,
} from '@durable-jev/agent-api'
import { refusalMessages } from './labels'
import type { Incident, OrderOptions, OrderStatus, RerouteProposal, Shipment } from './order-entry'

export type {
  A2aAgentCard,
  Actor,
  AgentStatus,
  PolicyText,
  RuleCheck,
  RuleInfo,
  TaskDecision,
  TimelineEntry,
}

export type CaseSummary = ApiCaseSummary<OrderStatus>
export type Investigation = ApiInvestigation<Incident, RerouteProposal>
export type CaseDetail = ApiCaseDetail<OrderStatus, Shipment, Investigation>
export type OrderForm = EntryForm<Shipment, OrderOptions>

export type AgentNames = Readonly<Record<string, string>>

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api${path}`, init)
  const body: unknown = await response.json()
  if (!response.ok) {
    const { reason, message, error } = body as ErrorBody
    throw new Error((reason && refusalMessages[reason]) ?? message ?? error ?? response.statusText)
  }
  return body as T
}

const asActor = (actor: Actor) => ({ 'x-demo-role': actor.role, 'x-demo-user': actor.id })

export const api = {
  cases: () => request<CaseSummary[]>('/cases'),
  caseDetail: (caseId: string) => request<CaseDetail>(`/cases/${encodeURIComponent(caseId)}`),
  rules: () => request<{ ruleSetVersion: string; rules: RuleInfo[] }>('/rules'),
  tasks: (role: Role) => request<HumanTask[]>(`/tasks?role=${role}`),
  decide: (taskId: string, decision: TaskDecision, actor: Actor) =>
    request<TaskDecisionAccepted>(`/tasks/${encodeURIComponent(taskId)}/decision`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...asActor(actor) },
      body: JSON.stringify(decision),
    }),
  dispatch: (caseId: string, actor: Actor) =>
    request<CaseSummary>(`/cases/${encodeURIComponent(caseId)}/dispatch`, {
      method: 'POST',
      headers: asActor(actor),
    }),
  revise: (caseId: string, index: number) =>
    request<CaseSummary>(`/cases/${encodeURIComponent(caseId)}/revisions/${index}`, {
      method: 'POST',
    }),
  reportIncident: (caseId: string, index: number) =>
    request<IncidentReported>(`/cases/${encodeURIComponent(caseId)}/incidents/${index}`, {
      method: 'POST',
    }),
  decideProposal: (investigationId: string, type: 'confirm' | 'reject', actor: Actor) =>
    request<CaseSummary>(`/investigations/${encodeURIComponent(investigationId)}/decision`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...asActor(actor) },
      body: JSON.stringify({ type }),
    }),
  orderForm: () => request<OrderForm>('/order-form'),
  submitOrder: (sampleId: string, shipment: Shipment) =>
    request<CaseSummary>('/orders', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ sampleId, entry: shipment } satisfies NewEntry<Shipment>),
    }),
  timeline: (caseId: string) =>
    request<TimelineEntry[]>(`/cases/${encodeURIComponent(caseId)}/timeline`),
  agents: () => request<AgentStatus[]>('/agents'),
  policy: () => request<PolicyText>('/policy'),
  agentCard: (agentId: string) => request<A2aAgentCard>(`/agents/${agentId}/card`),
  controlService: (name: string, verb: 'crash' | 'start') =>
    request<unknown>(`/demo/services/${name}/${verb}`, { method: 'POST' }),
  reset: () => request<{ cases: number }>('/demo/reset', { method: 'POST' }),
  resetCase: (caseId: string) =>
    request<CaseSummary>(`/cases/${encodeURIComponent(caseId)}/reset`, { method: 'POST' }),
}
