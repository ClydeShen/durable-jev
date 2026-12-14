import type { CaseDetail, DomainView, Role, RuleInfo } from '@durable-jev/agent-api'
import { checkStatusLabels } from '@durable-jev/agent-client'
import { Badge, type BadgeVariant } from '../../components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card'
import { Icon, type IconName } from '../../components/ui/icon'
import { InfoTooltip } from '../../components/ui/tooltip'
import { cn } from '../../lib/cn'
import {
  buildRoleDecisionContext,
  type ContextCheck,
  type ContextMetric,
  type ContextRecord,
  type DecisionContext,
} from './decision-context'

const metricToneClasses: Record<BadgeVariant, string> = {
  neutral: 'text-foreground',
  primary: 'text-role-text',
  accent: 'text-accent',
  success: 'text-success-text',
  warning: 'text-warning-text',
  destructive: 'text-destructive-text',
  info: 'text-info-text',
}

const checkBadgeVariants: Record<string, BadgeVariant> = {
  PASS: 'success',
  FAIL: 'destructive',
  ERROR: 'destructive',
  WAITING_HUMAN: 'warning',
  BLOCKED_DEPENDENCY: 'warning',
  INVALIDATED: 'warning',
}

function MetricItem({ metric }: { metric: ContextMetric }) {
  const toneClass = metric.tone ? metricToneClasses[metric.tone] : 'text-foreground'
  return (
    <div className="min-w-0 space-y-0.5">
      <dt className="text-[11px] font-medium text-muted-foreground">{metric.label}</dt>
      <dd className={cn('text-xs font-medium tabular-nums break-words', toneClass)}>
        {metric.value}
      </dd>
    </div>
  )
}

function RecordCard({ record }: { record: ContextRecord }) {
  return (
    <div className="space-y-2 rounded-md border border-border/70 bg-card px-3 py-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-foreground">{record.title}</span>
        {record.badge && <Badge variant={record.badgeTone ?? 'neutral'}>{record.badge}</Badge>}
      </div>
      {record.fields.length > 0 && (
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-4">
          {record.fields.map((field) => (
            <MetricItem key={`${record.title}-${field.label}`} metric={field} />
          ))}
        </dl>
      )}
      {record.note && (
        <p className="rounded bg-muted/50 px-2.5 py-1.5 text-xs leading-relaxed text-foreground">
          {record.note}
        </p>
      )}
    </div>
  )
}

function CheckBadge({ check }: { check: ContextCheck }) {
  const label = checkStatusLabels[check.status] ?? check.status
  const idText = check.scopeLabel ? `${check.ruleId}@${check.scopeLabel}` : check.ruleId
  const detailText = check.detail ? ` (${check.detail})` : ''
  return (
    <span title={`${check.title}: ${label}${detailText}`}>
      <Badge variant={checkBadgeVariants[check.status] ?? 'neutral'}>
        <span className="font-mono">{idText}</span>
        <span className="opacity-80">{label}</span>
      </Badge>
    </span>
  )
}

export function DecisionContextPanel({ context }: { context: DecisionContext }) {
  return (
    <div className="space-y-3 rounded-md border border-border/80 bg-muted/25 p-3.5">
      <div className="flex items-center gap-2">
        <Icon name={context.icon} className="size-3.5 text-primary" />
        <h4 className="text-xs font-semibold uppercase tracking-wide text-foreground">
          {context.title}
        </h4>
        <InfoTooltip label={context.title} description={context.tooltip} />
      </div>

      {context.metrics.length > 0 && (
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 sm:grid-cols-4">
          {context.metrics.map((metric) => (
            <MetricItem key={metric.label} metric={metric} />
          ))}
        </dl>
      )}

      {context.records.length > 0 && (
        <div className="space-y-2">
          {context.records.map((record) => (
            <RecordCard
              key={`${record.title}-${record.badge ?? ''}-${record.note ?? ''}`}
              record={record}
            />
          ))}
        </div>
      )}

      {context.checks.length > 0 && (
        <div className="space-y-1.5 border-t border-border/60 pt-2.5">
          <span className="block text-[11px] font-medium text-muted-foreground">
            Applicable checks
          </span>
          <div className="flex flex-wrap gap-1.5">
            {context.checks.map((check) => (
              <CheckBadge key={`${check.ruleId}-${check.scopeLabel ?? 'order'}`} check={check} />
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

export function RoleContextCard({
  forRole,
  detail,
  domain,
  rules,
  icon,
  title,
  tooltip,
}: {
  forRole: Role
  detail: CaseDetail
  domain: DomainView
  rules: readonly RuleInfo[]
  icon: IconName
  title: string
  tooltip: string
}) {
  const context = buildRoleDecisionContext({ role: forRole, detail, domain, rules })
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <Icon name={icon} className="text-primary" />
          <CardTitle>{title}</CardTitle>
          <InfoTooltip label={title} description={tooltip} />
        </div>
      </CardHeader>
      <CardContent>
        <DecisionContextPanel context={context} />
      </CardContent>
    </Card>
  )
}
