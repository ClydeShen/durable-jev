import type { CheckScope, HumanTask, RuleOutcome } from '@durable-jev/agent-api'
import { kindLabels, mostSevere } from '@durable-jev/agent-client'
import type { AgentNames, RuleInfo } from '../api'
import { domainWords, judgeLabel, kindExplanations, scopeName, scopeRuleText } from '../labels'
import { Chip, RoleChip, StatusBadge, Tag, Tags } from './chips'
import { ExpressionLine, RuleCheckView } from './RuleCheckView'
import { Drawer, Field, Fields, Section } from './ui'

const applicabilityLabels: Record<string, string> = {
  destinations: 'destination',
  commodityGroups: 'commodity group',
  customers: 'customer',
}

const scopeLabel = (scope: CheckScope) => scopeName(scope, true)

const sameScope = (a: CheckScope, b: CheckScope) => scopeLabel(a) === scopeLabel(b)

/** Who the result waits for: the open task's role, and its step in an approval chain. */
function WaitingFor({ tasks }: { tasks: readonly HumanTask[] }) {
  if (tasks.length === 0) return <span className="muted">No task opened yet</span>
  return (
    <span className="chips">
      {tasks.map((task) => (
        <RoleChip
          key={task.humanTaskId}
          forRole={task.requiredRole}
          note={
            task.approvalChain
              ? `step ${task.approvalChain.stepIndex + 1} of ${task.approvalChain.stepCount}`
              : undefined
          }
        />
      ))}
    </span>
  )
}

interface OpenCitation {
  evidence: string
  quote?: string
}

interface OpenJudgementObservation {
  status: string
  rationale: string
  citations: OpenCitation[]
  confidence: number
}

function isOpenCitation(value: unknown): value is OpenCitation {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as { evidence?: unknown }).evidence === 'string'
  )
}

function openJudgementOf(value: unknown): OpenJudgementObservation | undefined {
  if (typeof value !== 'object' || value === null) return undefined
  const candidate = value as Record<string, unknown>
  if (
    typeof candidate.status !== 'string' ||
    typeof candidate.rationale !== 'string' ||
    typeof candidate.confidence !== 'number' ||
    !Array.isArray(candidate.citations) ||
    !candidate.citations.every(isOpenCitation)
  ) {
    return undefined
  }
  return {
    status: candidate.status,
    rationale: candidate.rationale,
    citations: candidate.citations,
    confidence: candidate.confidence,
  }
}

function minimumConfidenceOf(rule: RuleInfo): number | undefined {
  const passWhen = rule.definition.judgement?.passWhen
  if (!passWhen || !('confidenceAtLeast' in passWhen)) return undefined
  const setting = passWhen.confidenceAtLeast
  const raw = typeof setting === 'number' ? setting : rule.parameters[setting]
  return typeof raw === 'number' && Number.isFinite(raw) ? raw : undefined
}

function waitingReasonOf(
  observed: OpenJudgementObservation,
  minimumConfidence: number | undefined,
): string {
  if (observed.status === 'UNCERTAIN') return 'Judge answered uncertain'
  if (minimumConfidence !== undefined && observed.confidence < minimumConfidence) {
    return `Confidence (${observed.confidence}) below threshold (${minimumConfidence})`
  }
  return `Judge outcome: ${observed.status}`
}

function OpenCitations({ citations }: { citations: readonly OpenCitation[] }) {
  if (citations.length === 0) return <span className="muted">None</span>
  return (
    <ul className="citations">
      {citations.map((citation) => (
        <li key={`${citation.evidence}:${citation.quote ?? ''}`}>
          <Chip>{citation.evidence}</Chip>
          {citation.quote && <span className="citation-quote">"{citation.quote}"</span>}
        </li>
      ))}
    </ul>
  )
}

function OpenJudgementFields({
  rule,
  observed,
  waitingReason,
  waitingTasks,
}: {
  rule: RuleInfo
  observed: OpenJudgementObservation
  waitingReason?: string
  waitingTasks?: readonly HumanTask[]
}) {
  return (
    <>
      <Field label="Judged by">{judgeLabel(rule.definition.judgement?.judge)}</Field>
      <Field label="Judge outcome">{observed.status}</Field>
      {waitingReason && <Field label="Why waiting">{waitingReason}</Field>}
      {waitingTasks && (
        <Field label="Waits for">
          <WaitingFor tasks={waitingTasks} />
        </Field>
      )}
      <Field label="Confidence">{observed.confidence}</Field>
      <Field label="Rationale">{observed.rationale}</Field>
      <Field label="Citations">
        <OpenCitations citations={observed.citations} />
      </Field>
    </>
  )
}

function ObservedValue({ value }: { value: unknown }) {
  if (value === undefined) return <span className="muted">None</span>
  if (value === null || typeof value !== 'object') return <>{String(value)}</>
  return <pre className="data">{JSON.stringify(value, null, 2)}</pre>
}

function OutcomeCard({
  rule,
  outcome,
  openTasks,
  onOpenRule,
}: {
  rule: RuleInfo
  outcome: RuleOutcome
  /** The rule's open human tasks; the ones for this scope are what the result waits for. */
  openTasks: readonly HumanTask[]
  onOpenRule(ruleId: string): void
}) {
  const waiting = outcome.status === 'WAITING_HUMAN'
  const scopeTasks = openTasks.filter((task) => sameScope(task.scope, outcome.scope))
  const openJudgement = openJudgementOf(outcome.observedValue)
  return (
    <article className={`outcome-card check-status ${outcome.status}`}>
      <header>
        <strong>{scopeLabel(outcome.scope)}</strong>
        <StatusBadge status={outcome.status} />
        {outcome.reused && <Tag>Earlier result kept</Tag>}
      </header>
      <Fields>
        {openJudgement && (
          <OpenJudgementFields
            rule={rule}
            observed={openJudgement}
            waitingReason={
              waiting ? waitingReasonOf(openJudgement, minimumConfidenceOf(rule)) : undefined
            }
            waitingTasks={waiting ? scopeTasks : undefined}
          />
        )}
        {!openJudgement && waiting && (
          <Field label="Waits for">
            <WaitingFor tasks={scopeTasks} />
          </Field>
        )}
        {outcome.error && <Field label="Error">{outcome.error}</Field>}
        {!openJudgement && !(waiting || outcome.error) && (
          <Field label="Observed value">
            <ObservedValue value={outcome.observedValue} />
          </Field>
        )}
        {outcome.blockedBy.length > 0 && (
          <Field label="Blocked by">
            {outcome.blockedBy.map((ruleId) => (
              <Chip key={ruleId} onClick={() => onOpenRule(ruleId)}>
                {ruleId}
              </Chip>
            ))}
          </Field>
        )}
        {outcome.invalidatedBy && (
          <Field label="Decided again after">{outcome.invalidatedBy}</Field>
        )}
      </Fields>
    </article>
  )
}

function RuleChips({
  ruleIds,
  onOpenRule,
}: {
  ruleIds: string[]
  onOpenRule(ruleId: string): void
}) {
  if (ruleIds.length === 0) return <span className="muted">None</span>
  return (
    <span className="chips">
      {ruleIds.map((ruleId) => (
        <Chip key={ruleId} onClick={() => onOpenRule(ruleId)}>
          {ruleId}
        </Chip>
      ))}
    </span>
  )
}

function Relations({
  rule,
  rules,
  agentNames,
  onOpenRule,
}: Omit<Props, 'outcomes' | 'openTasks' | 'onClose'>) {
  const { definition } = rule
  const dependents = rules.filter((other) => other.dependsOn.includes(rule.ruleId))
  const applicability = Object.entries(definition.applicability ?? {})
  return (
    <Fields>
      <Field label="Owned by">{agentNames[rule.owner] ?? rule.owner}</Field>
      <Field label="Checked">{scopeRuleText(rule.scope)}</Field>
      <Field label="Waits for rules">
        <RuleChips ruleIds={rule.dependsOn} onOpenRule={onOpenRule} />
      </Field>
      <Field label="Its result feeds">
        <RuleChips ruleIds={dependents.map((other) => other.ruleId)} onOpenRule={onOpenRule} />
      </Field>
      {definition.appliesWhen && (
        <Field label="Applies only when">
          <ExpressionLine expression={definition.appliesWhen} onOpenRule={onOpenRule} />
        </Field>
      )}
      {applicability.length > 0 && (
        <Field label="Specific rule, selected for">
          <Tags
            items={applicability.flatMap(([dimension, values]) =>
              values.map((value) => `${applicabilityLabels[dimension] ?? dimension} ${value}`),
            )}
          />
        </Field>
      )}
      <Field label="When data is missing">
        {definition.unknownPolicy === 'block' ? 'Unknown; later rules wait' : 'Handed to a person'}
      </Field>
      <Field label="Decided again when these change">
        <Tags
          items={definition.invalidationTriggers.map(
            (change) => domainWords.changeLabels[change] ?? change,
          )}
        />
      </Field>
    </Fields>
  )
}

interface Props {
  rule: RuleInfo
  rules: RuleInfo[]
  agentNames: AgentNames
  outcomes: RuleOutcome[]
  /** This rule's open human tasks. */
  openTasks: HumanTask[]
  onOpenRule(ruleId: string): void
  onClose(): void
}

export function RuleDetail({
  rule,
  rules,
  agentNames,
  outcomes,
  openTasks,
  onOpenRule,
  onClose,
}: Props) {
  return (
    <Drawer
      onClose={onClose}
      heading={
        <>
          <Chip>{rule.ruleId}</Chip>
          <h3>{rule.title}</h3>
          <StatusBadge status={mostSevere(outcomes.map((outcome) => outcome.status))} />
        </>
      }
    >
      <Section title="What this rule checks">
        {rule.clause ? (
          <>
            {rule.clause.paragraphs.map((paragraph) => (
              <blockquote key={paragraph} className="policy">
                {paragraph}
              </blockquote>
            ))}
            <p className="source">
              From the policy <Tag>{rule.clause.section}</Tag>
            </p>
          </>
        ) : (
          <p className="muted">The policy text for this rule was not found.</p>
        )}
      </Section>
      <Section title={`How it checks: ${kindLabels[rule.kind]}, ${kindExplanations[rule.kind]}`}>
        <RuleCheckView
          check={rule.definition}
          parameters={rule.parameters}
          onOpenRule={onOpenRule}
        />
      </Section>
      <Section title="How it relates to other rules">
        <Relations rule={rule} rules={rules} agentNames={agentNames} onOpenRule={onOpenRule} />
      </Section>
      <Section title="Result in this order">
        {outcomes.length === 0 ? (
          <p className="muted">
            This rule was not evaluated for this order (it does not apply, or its turn has not
            come).
          </p>
        ) : (
          outcomes.map((outcome) => (
            <OutcomeCard
              key={JSON.stringify(outcome.scope)}
              rule={rule}
              outcome={outcome}
              openTasks={openTasks}
              onOpenRule={onOpenRule}
            />
          ))
        )}
      </Section>
    </Drawer>
  )
}
