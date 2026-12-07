import { z } from 'zod'
import type {
  A2aAgentCard,
  AgentStatus,
  CaseDetail,
  CaseSummary,
  DomainView,
  EntryForm,
  HumanTask,
  IncidentReported,
  PolicyText,
  RuleInfo,
  TaskDecisionAccepted,
  TimelineEntry,
} from './types.js'
import {
  a2aAgentCardSchema,
  agentStatusSchema,
  caseDetailSchema,
  caseSummarySchema,
  domainViewSchema,
  entryFormSchema,
  errorBodySchema,
  humanTaskSchema,
  investigationDecisionSchema,
  investigationSchema,
  newEntrySchema,
  policyTextSchema,
  roleSchema,
  ruleInfoSchema,
  taskDecisionAcceptedSchema,
  taskDecisionSchema,
  timelineEntrySchema,
} from './wire.js'

export interface EndpointSpec {
  summary: string
  status?: 200 | 201 | 202
  params?: z.ZodObject
  query?: z.ZodObject
  body?: z.ZodType
  actor?: true
  response: z.ZodType
}

type Endpoint<TResponse> = EndpointSpec & { response: z.ZodType<TResponse> }

const endpoint = <TResponse>(spec: Endpoint<TResponse>): Endpoint<TResponse> => spec

const scriptedIndex = z
  .string()
  .regex(/^\d+$/)
  .meta({ description: 'The position of the scripted action in the case.' })

export const endpoints: { [Key in keyof Endpoints]: Endpoint<Endpoints[Key]> } = {
  'GET /cases': endpoint({
    summary: 'Every case in the list.',
    response: z.array(caseSummarySchema),
  }),
  'GET /cases/:caseId': endpoint({
    summary: 'One case with its rule outcomes, tasks and scripted actions.',
    response: caseDetailSchema,
  }),
  'GET /cases/:caseId/timeline': endpoint({
    summary: "The case's events, oldest first.",
    response: z.array(timelineEntrySchema),
  }),
  'POST /cases/:caseId/revisions/:index': endpoint({
    summary: 'Applies a scripted revision.',
    params: z.object({ index: scriptedIndex }),
    response: caseSummarySchema,
  }),
  'POST /cases/:caseId/reset': endpoint({
    summary: 'Starts the case over from its first submission.',
    response: caseSummarySchema,
  }),
  'POST /cases/:caseId/dispatch': endpoint({
    summary: 'Dispatches a ready case; needs the actor headers.',
    actor: true,
    response: caseSummarySchema,
  }),
  'POST /cases/:caseId/incidents/:index': endpoint({
    summary: 'Reports a scripted incident: the investigation it started.',
    status: 202,
    params: z.object({ index: scriptedIndex }),
    response: investigationSchema,
  }),
  'POST /investigations/:investigationId/decision': endpoint({
    summary: "Confirms or rejects an investigation's proposal.",
    actor: true,
    body: investigationDecisionSchema,
    response: caseSummarySchema,
  }),
  'GET /domain': endpoint({
    summary: 'What the console renders of the domain.',
    response: domainViewSchema,
  }),
  'GET /order-form': endpoint({
    summary: 'The new-case form.',
    response: entryFormSchema,
  }),
  'POST /orders': endpoint({
    summary: 'Submits a new case.',
    status: 201,
    body: newEntrySchema,
    response: caseSummarySchema,
  }),
  'GET /tasks': endpoint({
    summary: 'Open human tasks, optionally for one role.',
    query: z.object({ role: roleSchema.optional() }),
    response: z.array(humanTaskSchema),
  }),
  'POST /tasks/:taskId/decision': endpoint({
    summary: 'Decides or completes a human task; needs the actor headers.',
    actor: true,
    body: taskDecisionSchema,
    response: taskDecisionAcceptedSchema,
  }),
  'GET /policy': endpoint({
    summary: 'The policy text.',
    response: policyTextSchema,
  }),
  'GET /rules': endpoint({
    summary: 'Every rule with its definition.',
    response: z.object({ ruleSetVersion: z.string(), rules: z.array(ruleInfoSchema) }),
  }),
  'GET /agents': endpoint({
    summary: "Every agent's state.",
    response: z.array(agentStatusSchema),
  }),
  'GET /agents/:agentId/card': endpoint({
    summary: "The agent's A2A Agent Card.",
    response: a2aAgentCardSchema,
  }),
  'POST /demo/services/:name/:verb': endpoint({
    summary: 'Crashes or starts a service (demo mode only).',
    params: z.object({ verb: z.enum(['crash', 'start']) }),
    response: z.record(z.string(), z.unknown()),
  }),
  'POST /demo/reset': endpoint({
    summary: 'Restores the demo cases.',
    response: z.object({ cases: z.number() }),
  }),
}

export const errorResponse = errorBodySchema

export interface Endpoints {
  'GET /cases': CaseSummary[]
  'GET /cases/:caseId': CaseDetail
  'GET /cases/:caseId/timeline': TimelineEntry[]
  'POST /cases/:caseId/revisions/:index': CaseSummary
  'POST /cases/:caseId/reset': CaseSummary
  'POST /cases/:caseId/dispatch': CaseSummary
  'POST /cases/:caseId/incidents/:index': IncidentReported
  'POST /investigations/:investigationId/decision': CaseSummary
  'GET /domain': DomainView
  'GET /order-form': EntryForm
  'POST /orders': CaseSummary
  'GET /tasks': HumanTask[]
  'POST /tasks/:taskId/decision': TaskDecisionAccepted
  'GET /policy': PolicyText
  'GET /rules': { ruleSetVersion: string; rules: RuleInfo[] }
  'GET /agents': AgentStatus[]
  'GET /agents/:agentId/card': A2aAgentCard
  'POST /demo/services/:name/:verb': Record<string, unknown>
  'POST /demo/reset': { cases: number }
}
