import type {
  Actor,
  CaseDetail,
  CaseSummary,
  DomainView,
  HumanTask,
  Role,
  RuleInfo,
} from '@durable-jev/agent-api'
import type { createAgentClient } from '@durable-jev/agent-client'
import type { ReactNode } from 'react'

export type AgentClient = ReturnType<typeof createAgentClient>

export type ActionResult<T = unknown> =
  | { ok: true; data: T }
  | { ok: false; message: string; reason?: string }

export interface ActionExecutor {
  readonly pending: boolean
  readonly lastError?: string
  readonly lastSuccess?: string
  clearFeedback(): void
  run<T>(work: () => Promise<T>, successMessage: string): Promise<ActionResult<T>>
}

export interface SessionRole {
  readonly role: Role
  readonly label: string
  readonly operatorId: string
}

export interface SessionState {
  readonly domain: DomainView | undefined
  readonly actor: Actor | undefined
  readonly roles: readonly SessionRole[]
  readonly client: AgentClient
  readonly loading: boolean
  readonly error: string | undefined
  signIn(role: Role): void
  signOut(): void
}

export interface EntrySlotProps {
  onCreated(caseId: string): void
  onCancel(): void
  executor: ActionExecutor
}

export interface TaskFormProps {
  task: HumanTask
  rule?: RuleInfo
  rules?: readonly RuleInfo[]
  detail?: CaseDetail
  domain: DomainView
  executor: ActionExecutor
  actor?: Actor
}

export interface RoleWorkspaceProps {
  role: Role
  roleLabel: string
  actor: Actor
  tasks: readonly HumanTask[]
  cases: readonly CaseSummary[]
  selectedCaseId?: string
  detail?: CaseDetail
  rules: readonly RuleInfo[]
  domain: DomainView
  executor: ActionExecutor
  renderTaskForm(props: TaskFormProps): ReactNode
}

export interface CaseActionsSlotProps {
  detail: CaseDetail
  actor: Actor
  domain: DomainView
  executor: ActionExecutor
}
