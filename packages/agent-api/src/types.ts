import type { z } from 'zod'
import type {
  a2aAgentCardSchema,
  agentStatusSchema,
  caseDetailSchema,
  caseSummarySchema,
  checkScopeSchema,
  checkStatusSchema,
  domainViewSchema,
  entryFormSchema,
  errorBodySchema,
  evaluationKindSchema,
  humanTaskSchema,
  investigationSchema,
  judgeNameSchema,
  newEntrySchema,
  policyTextSchema,
  questionKindSchema,
  roleSchema,
  ruleInfoSchema,
  ruleOutcomeSchema,
  taskDecisionAcceptedSchema,
  taskDecisionSchema,
  timelineEntrySchema,
  viewEntryFormSchema,
} from './wire.js'

export type CheckStatus = z.infer<typeof checkStatusSchema>
export type EvaluationKind = z.infer<typeof evaluationKindSchema>
export type JudgeName = z.infer<typeof judgeNameSchema>
export type QuestionKind = z.infer<typeof questionKindSchema>
export type Role = z.infer<typeof roleSchema>
export type CheckScope = z.infer<typeof checkScopeSchema>
export type RuleOutcome = z.infer<typeof ruleOutcomeSchema>
export type RuleInfo = z.infer<typeof ruleInfoSchema>
export type RuleCheck = RuleInfo['definition']
export type HumanTask = z.infer<typeof humanTaskSchema>
export type AgentStatus = z.infer<typeof agentStatusSchema>
export type PolicyText = z.infer<typeof policyTextSchema>
export type A2aAgentCard = z.infer<typeof a2aAgentCardSchema>
export type TimelineEntry = z.infer<typeof timelineEntrySchema>
export type DomainView = z.infer<typeof domainViewSchema>
export type ViewEntryForm = z.infer<typeof viewEntryFormSchema>
export type ViewEntryInput = NonNullable<ViewEntryForm['sections'][number]['fields']>[number]
export type TaskDecision = z.infer<typeof taskDecisionSchema>
export type TaskDecisionAccepted = z.infer<typeof taskDecisionAcceptedSchema>
export type ErrorBody = z.infer<typeof errorBodySchema>
/** A person acting; sent as the `x-demo-role` and `x-demo-user` headers. */
export type Actor = { id: string; role: Role }

type CaseSummaryBase = z.infer<typeof caseSummarySchema>
export type CaseSummary<TStatus extends string = string> = Omit<CaseSummaryBase, 'status'> & {
  status: TStatus
}

type InvestigationBase = z.infer<typeof investigationSchema>
export type Investigation<TIncident = object, TProposal = object> = Omit<
  InvestigationBase,
  'incident' | 'proposal'
> & { incident: TIncident; proposal?: TProposal }

type CaseDetailBase = z.infer<typeof caseDetailSchema>
export type CaseDetail<
  TStatus extends string = string,
  TCaseData = object,
  TInvestigation = Investigation,
> = CaseSummary<TStatus> &
  Omit<CaseDetailBase, keyof CaseSummaryBase | 'caseData' | 'investigations'> & {
    caseData: TCaseData
    investigations: TInvestigation[]
  }

type EntryFormBase = z.infer<typeof entryFormSchema>
export type EntryForm<TEntry = object, TOptions = object> = {
  samples: (Omit<EntryFormBase['samples'][number], 'entry'> & { entry: TEntry })[]
  options: TOptions
}

type NewEntryBase = z.infer<typeof newEntrySchema>
export type NewEntry<TEntry = object> = Omit<NewEntryBase, 'entry'> & { entry: TEntry }

export type IncidentReported = Investigation
