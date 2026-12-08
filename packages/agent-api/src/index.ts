/**
 * The published HTTP API of the agents and the coordinator, as the console uses it: zod schemas
 * for the JSON wire shapes, the TypeScript types inferred from them, the endpoint declarations
 * and the OpenAPI document generated from those. No dependency on the rule core or any domain.
 * Everything a domain contributes is opaque here (`object` or a type parameter); a client
 * narrows it from what the domain declares. All paths are relative to the coordinator's `/api`.
 */
export { type Endpoints, endpoints, errorResponse } from './endpoints.js'
export type {
  A2aAgentCard,
  Actor,
  AgentStatus,
  CaseDetail,
  CaseSummary,
  CheckScope,
  CheckStatus,
  DomainView,
  EntryForm,
  ErrorBody,
  EvaluationKind,
  HumanTask,
  IncidentReported,
  Investigation,
  JudgeName,
  NewEntry,
  PolicyText,
  QuestionKind,
  Role,
  RuleCheck,
  RuleInfo,
  RuleOutcome,
  TaskDecision,
  TaskDecisionAccepted,
  TimelineEntry,
  ViewEntryForm,
  ViewEntryInput,
} from './types.js'
