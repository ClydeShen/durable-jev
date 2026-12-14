import type {
  A2aAgentCard,
  Actor,
  AgentStatus,
  CaseDetail,
  CaseSummary,
  DomainView,
  EntryForm,
  ErrorBody,
  HumanTask,
  IncidentReported,
  NewEntry,
  PolicyText,
  Role,
  RuleInfo,
  TaskDecision,
  TaskDecisionAccepted,
  TimelineEntry,
} from '@durable-jev/agent-api'
import { AgentApiError, resolveRefusalMessage } from './errors.js'

export interface AgentClientOptions {
  baseUrl?: string
  getRefusalTexts?: () => Readonly<Record<string, string>>
}

export interface AgentClient {
  cases(): Promise<CaseSummary[]>
  caseDetail(caseId: string): Promise<CaseDetail>
  rules(): Promise<{ ruleSetVersion: string; rules: RuleInfo[] }>
  tasks(role?: Role): Promise<HumanTask[]>
  decide(taskId: string, decision: TaskDecision, actor: Actor): Promise<TaskDecisionAccepted>
  complete(caseId: string, actor: Actor): Promise<CaseSummary>
  revise(caseId: string, index: number): Promise<CaseSummary>
  reportIncident(caseId: string, index: number): Promise<IncidentReported>
  decideProposal(
    investigationId: string,
    type: 'confirm' | 'reject',
    actor: Actor,
  ): Promise<CaseSummary>
  domain(): Promise<DomainView>
  entryForm(): Promise<EntryForm>
  submitEntry(sampleId: string, entry: object): Promise<CaseSummary>
  timeline(caseId: string): Promise<TimelineEntry[]>
  agents(): Promise<AgentStatus[]>
  policy(): Promise<PolicyText>
  agentCard(agentId: string): Promise<A2aAgentCard>
  controlService(name: string, verb: 'crash' | 'start'): Promise<Record<string, unknown>>
  reset(): Promise<{ cases: number }>
  resetCase(caseId: string): Promise<CaseSummary>
}

export function actorHeaders(actor: Actor): Record<string, string> {
  return { 'x-demo-role': actor.role, 'x-demo-user': actor.id }
}

async function readErrorBody(response: Response): Promise<Partial<ErrorBody>> {
  try {
    const parsed: unknown = await response.json()
    return typeof parsed === 'object' && parsed !== null ? (parsed as Partial<ErrorBody>) : {}
  } catch {
    return {}
  }
}

export function createAgentClient(options: AgentClientOptions = {}): AgentClient {
  const baseUrl = (options.baseUrl ?? '/api').replace(/\/$/, '')

  async function request<T>(path: string, init?: RequestInit): Promise<T> {
    const response = await fetch(`${baseUrl}${path}`, init)
    if (!response.ok) {
      const body = await readErrorBody(response)
      const message = resolveRefusalMessage({
        reason: body.reason,
        serverMessage: body.message,
        error: body.error,
        statusText: response.statusText || `HTTP ${response.status}`,
        domainRefusalTexts: options.getRefusalTexts?.(),
      })
      throw new AgentApiError(message, response.status, body.reason, body.message)
    }
    return (await response.json()) as T
  }

  return {
    cases: () => request<CaseSummary[]>('/cases'),
    caseDetail: (caseId) => request<CaseDetail>(`/cases/${encodeURIComponent(caseId)}`),
    rules: () => request<{ ruleSetVersion: string; rules: RuleInfo[] }>('/rules'),
    tasks: (role) =>
      request<HumanTask[]>(role ? `/tasks?role=${encodeURIComponent(role)}` : '/tasks'),
    decide: (taskId, decision, actor) =>
      request<TaskDecisionAccepted>(`/tasks/${encodeURIComponent(taskId)}/decision`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...actorHeaders(actor) },
        body: JSON.stringify(decision),
      }),
    complete: (caseId, actor) =>
      request<CaseSummary>(`/cases/${encodeURIComponent(caseId)}/complete`, {
        method: 'POST',
        headers: actorHeaders(actor),
      }),
    revise: (caseId, index) =>
      request<CaseSummary>(`/cases/${encodeURIComponent(caseId)}/revisions/${index}`, {
        method: 'POST',
      }),
    reportIncident: (caseId, index) =>
      request<IncidentReported>(`/cases/${encodeURIComponent(caseId)}/incidents/${index}`, {
        method: 'POST',
      }),
    decideProposal: (investigationId, type, actor) =>
      request<CaseSummary>(`/investigations/${encodeURIComponent(investigationId)}/decision`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...actorHeaders(actor) },
        body: JSON.stringify({ type }),
      }),
    domain: () => request<DomainView>('/domain'),
    entryForm: () => request<EntryForm>('/entry-form'),
    submitEntry: (sampleId, entry) =>
      request<CaseSummary>('/cases', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ sampleId, entry } satisfies NewEntry),
      }),
    timeline: (caseId) => request<TimelineEntry[]>(`/cases/${encodeURIComponent(caseId)}/timeline`),
    agents: () => request<AgentStatus[]>('/agents'),
    policy: () => request<PolicyText>('/policy'),
    agentCard: (agentId) => request<A2aAgentCard>(`/agents/${encodeURIComponent(agentId)}/card`),
    controlService: (name, verb) =>
      request<Record<string, unknown>>(`/demo/services/${encodeURIComponent(name)}/${verb}`, {
        method: 'POST',
      }),
    reset: () => request<{ cases: number }>('/demo/reset', { method: 'POST' }),
    resetCase: (caseId) =>
      request<CaseSummary>(`/cases/${encodeURIComponent(caseId)}/reset`, { method: 'POST' }),
  }
}
