import type { CheckStatus, DomainView, Investigation } from '@durable-jev/agent-api'
import { checkStatusLabels, moneyOf, valueAt } from '@durable-jev/agent-client'
import { type CaseActionContext, submitProposalDecision } from '../../case-actions/action-helpers'
import { Badge, type BadgeVariant } from '../../components/ui/badge'
import { Button } from '../../components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card'
import { Icon } from '../../components/ui/icon'
import { InfoTooltip } from '../../components/ui/tooltip'

type InvestigationConfig = NonNullable<DomainView['investigation']>
type ProposalField = InvestigationConfig['proposalFields'][number]

interface ProposalCheck {
  ruleId: string
  title: string
  scope: string
  status: CheckStatus
}

const statusVariants: Record<Investigation['status'], BadgeVariant> = {
  RUNNING: 'info',
  PROPOSED: 'warning',
  ESCALATED: 'warning',
  CONFIRMED: 'success',
  REJECTED: 'destructive',
  STALE: 'neutral',
}

const fallbackStatusLabels: Record<Investigation['status'], string> = {
  RUNNING: 'Investigating',
  PROPOSED: 'Awaiting a decision',
  ESCALATED: 'Handed to a person',
  CONFIRMED: 'Confirmed',
  REJECTED: 'Rejected',
  STALE: 'Out of date',
}

const checkVariants: Partial<Record<CheckStatus, BadgeVariant>> = {
  PASS: 'success',
  FAIL: 'destructive',
  ERROR: 'destructive',
  WAITING_HUMAN: 'warning',
}

function formatUtcTimestamp(raw: string): string {
  if (raw.length < 16) return raw
  return `${raw.slice(5, 10)} ${raw.slice(11, 16)} UTC`
}

function interpolateLead(template: string, incident: object): string {
  return template.replace(/\{([^}]+)\}/g, (_match, path: string) =>
    String(valueAt(incident, path) ?? ''),
  )
}

function ProposalChecks({ checks }: { checks: readonly ProposalCheck[] }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {checks.map((item) => (
        <span
          key={`${item.ruleId}@${item.scope}`}
          title={`${item.title}: ${checkStatusLabels[item.status]}`}
        >
          <Badge variant={checkVariants[item.status] ?? 'neutral'}>{item.ruleId}</Badge>
        </span>
      ))}
    </div>
  )
}

function ProposalValue({ field, value }: { field: ProposalField; value: unknown }) {
  if (field.format === 'chip') {
    return <Badge variant="primary">{String(value ?? '—')}</Badge>
  }
  if (field.format === 'money') {
    return <span>{moneyOf(Number(value ?? 0))}</span>
  }
  if (field.format === 'time') {
    return <span>{formatUtcTimestamp(String(value ?? ''))}</span>
  }
  if (field.format === 'checks' && Array.isArray(value)) {
    return <ProposalChecks checks={value as ProposalCheck[]} />
  }
  return <span>{value === undefined || value === null ? '—' : String(value)}</span>
}

function ProposalDetails({
  proposal,
  fields,
}: {
  proposal: object
  fields: readonly ProposalField[]
}) {
  const structuredFields = fields.filter((field) => field.format !== 'reasoning')
  const reasoningFields = fields.filter((field) => field.format === 'reasoning')

  return (
    <div className="space-y-3">
      <dl className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {structuredFields.map((field) => (
          <div key={field.path} className="space-y-0.5 text-sm">
            <dt className="text-xs font-medium text-muted-foreground">{field.label}</dt>
            <dd className="font-medium text-foreground">
              <ProposalValue field={field} value={valueAt(proposal, field.path)} />
            </dd>
          </div>
        ))}
      </dl>
      {reasoningFields.map((field) => (
        <blockquote
          key={field.path}
          className="space-y-1 rounded-md border-l-2 border-primary bg-muted/60 px-3 py-2 text-xs text-foreground"
        >
          <span className="block font-medium text-muted-foreground">{field.label}</span>
          <p className="leading-relaxed">{String(valueAt(proposal, field.path) ?? '')}</p>
        </blockquote>
      ))}
    </div>
  )
}

function InvestigationCard({
  investigation,
  config,
  ctx,
}: {
  investigation: Investigation
  config: InvestigationConfig
  ctx: CaseActionContext
}) {
  const statusLabel =
    config.statusLabels[investigation.status] ?? fallbackStatusLabels[investigation.status]
  const deciderLabel = ctx.domain.roleLabels[config.deciderRole] ?? config.deciderRole

  return (
    <Card>
      <CardHeader className="flex-wrap">
        <div className="flex flex-wrap items-center gap-2">
          <Icon name="shield" className="text-primary" />
          <CardTitle>Investigation</CardTitle>
          <Badge variant="neutral">{config.agentLabel}</Badge>
          <InfoTooltip
            label="Investigation proposal"
            description={`An investigation proposes changes; ${deciderLabel} decides whether to apply them.`}
          />
        </div>
        <Badge variant={statusVariants[investigation.status]}>{statusLabel}</Badge>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm text-muted-foreground">
          {interpolateLead(config.lead, investigation.incident)}
        </p>
        {investigation.status === 'RUNNING' && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Icon name="refresh" className="size-3.5 animate-spin text-info" />
            <span>Investigating...</span>
          </div>
        )}
        {investigation.proposal && (
          <ProposalDetails proposal={investigation.proposal} fields={config.proposalFields} />
        )}
        {investigation.escalation && (
          <blockquote className="space-y-1 rounded-md border-l-2 border-warning bg-warning-surface px-3 py-2 text-xs text-warning-text">
            <span className="block font-medium">Handed to a person because</span>
            <p className="leading-relaxed">{investigation.escalation}</p>
          </blockquote>
        )}
        {investigation.decidedBy && (
          <div className="flex items-center gap-2 border-t border-border pt-2.5 text-xs text-muted-foreground">
            <span>Decided by</span>
            <Badge variant="neutral">
              {ctx.domain.roleLabels[investigation.decidedBy.role] ?? investigation.decidedBy.role}
            </Badge>
            <span>({investigation.decidedBy.id})</span>
          </div>
        )}
        {investigation.status === 'PROPOSED' && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
            <span className="text-xs text-muted-foreground">Awaiting {deciderLabel}</span>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={ctx.executor.pending}
                onClick={() => {
                  void submitProposalDecision(investigation.investigationId, 'reject', ctx)
                }}
              >
                Reject
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                disabled={ctx.executor.pending}
                onClick={() => {
                  void submitProposalDecision(investigation.investigationId, 'confirm', ctx)
                }}
              >
                <Icon name="check" className="size-3.5" />
                <span>{config.confirmLabel}</span>
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

export function ProposalPanel({
  investigations,
  ctx,
}: {
  investigations: readonly Investigation[]
  ctx: CaseActionContext
}) {
  const config = ctx.domain.investigation
  if (!config || investigations.length === 0) return null

  return (
    <div className="space-y-3">
      {investigations.map((item) => (
        <InvestigationCard
          key={item.investigationId}
          investigation={item}
          config={config}
          ctx={ctx}
        />
      ))}
    </div>
  )
}
