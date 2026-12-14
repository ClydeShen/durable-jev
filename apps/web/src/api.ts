import type {
  A2aAgentCard,
  AgentStatus,
  CaseDetail as ApiCaseDetail,
  CaseSummary as ApiCaseSummary,
  Investigation as ApiInvestigation,
  PolicyText,
  RuleCheck,
  RuleInfo,
  TimelineEntry,
} from '@durable-jev/agent-api'
import { createAgentClient } from '@durable-jev/agent-client'
import { domainWords } from './labels'

export type { A2aAgentCard, AgentStatus, PolicyText, RuleCheck, RuleInfo, TimelineEntry }

export type CaseSummary = ApiCaseSummary
export type Investigation = ApiInvestigation
export type CaseDetail = ApiCaseDetail

export type AgentNames = Readonly<Record<string, string>>

const client = createAgentClient({ getRefusalTexts: () => domainWords.refusalTexts })

export const api = {
  cases: client.cases,
  caseDetail: client.caseDetail,
  rules: client.rules,
  tasks: () => client.tasks(),
  domain: client.domain,
  timeline: client.timeline,
  agents: client.agents,
  policy: client.policy,
  agentCard: client.agentCard,
  controlService: client.controlService,
  reset: client.reset,
  resetCase: client.resetCase,
}
