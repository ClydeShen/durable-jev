import type {
  A2aAgentCard,
  Actor,
  AgentStatus,
  CaseDetail as ApiCaseDetail,
  CaseSummary as ApiCaseSummary,
  Investigation as ApiInvestigation,
  EntryForm,
  PolicyText,
  RuleCheck,
  RuleInfo,
  TaskDecision,
  TimelineEntry,
} from '@durable-jev/agent-api'
import { createAgentClient } from '@durable-jev/agent-client'
import { domainWords } from './labels'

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

export type CaseSummary = ApiCaseSummary
export type Investigation = ApiInvestigation
export type CaseDetail = ApiCaseDetail
export type EntryFormView = EntryForm

export type AgentNames = Readonly<Record<string, string>>

export const api = createAgentClient({ getRefusalTexts: () => domainWords.refusalTexts })
