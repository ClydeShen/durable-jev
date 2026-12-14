import type { CaseDetail, DomainView, Investigation } from '@durable-jev/agent-api'
import { countOf, valueAt } from '@durable-jev/agent-client'
import { Badge, type BadgeVariant } from '../components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card'
import { Icon } from '../components/ui/icon'
import { InfoTooltip } from '../components/ui/tooltip'

const caseBadgeVariants: Record<string, BadgeVariant> = {
  READY: 'success',
  COMPLETED: 'success',
  AWAITING_HUMAN: 'warning',
  ON_HOLD: 'warning',
  TECHNICAL_FAILURE: 'destructive',
}

const investigationVariants: Record<Investigation['status'], BadgeVariant> = {
  RUNNING: 'info',
  PROPOSED: 'warning',
  ESCALATED: 'warning',
  CONFIRMED: 'success',
  REJECTED: 'destructive',
  STALE: 'neutral',
}

function formatFactValue(caseData: object, path: string, unit?: string): string {
  const raw = valueAt(caseData, path)
  if (Array.isArray(raw)) {
    return unit ? countOf(raw.length, unit) : String(raw.length)
  }
  if (typeof raw === 'number' && unit) {
    return countOf(raw, unit)
  }
  return raw === undefined || raw === null ? '—' : String(raw)
}

function latestInvestigationStatus(
  detail: CaseDetail,
  domain: DomainView,
): { label: string; variant: BadgeVariant } | undefined {
  const latest = detail.investigations[detail.investigations.length - 1]
  if (!latest) return undefined
  const label = domain.investigation?.statusLabels[latest.status] ?? latest.status
  return { label, variant: investigationVariants[latest.status] }
}

export function CaseSummaryCard({ detail, domain }: { detail: CaseDetail; domain: DomainView }) {
  const statusLabel = domain.statusLabels[detail.status] ?? detail.status
  const statusVariant = caseBadgeVariants[detail.status] ?? 'info'
  const investigation = latestInvestigationStatus(detail, domain)

  return (
    <Card>
      <CardHeader className="flex-wrap">
        <div className="flex flex-wrap items-center gap-2">
          <Icon name="package" className="text-primary" />
          <CardTitle>{detail.caseId}</CardTitle>
          <Badge variant={statusVariant}>{statusLabel}</Badge>
          <Badge variant="neutral">Revision r{detail.caseRevision}</Badge>
          <InfoTooltip
            label="Order summary"
            description="Current status, revision, declared counts, and awaiting roles."
          />
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm leading-relaxed text-muted-foreground">{detail.story}</p>
        <dl className="grid grid-cols-2 gap-3 border-t border-border pt-3 text-sm">
          {domain.caseFacts.map((fact) => (
            <div key={fact.path} className="space-y-0.5">
              <dt className="text-xs font-medium text-muted-foreground">{fact.label}</dt>
              <dd className="font-medium text-foreground">
                {formatFactValue(detail.caseData, fact.path, fact.unit)}
              </dd>
            </div>
          ))}
          <div className="col-span-2 space-y-1">
            <dt className="text-xs font-medium text-muted-foreground">Waiting for</dt>
            <dd className="flex flex-wrap gap-1.5">
              {detail.waitingOn.length === 0 ? (
                <span className="text-muted-foreground">—</span>
              ) : (
                detail.waitingOn.map((role) => (
                  <Badge key={role} variant="warning">
                    {domain.roleLabels[role] ?? role}
                  </Badge>
                ))
              )}
            </dd>
          </div>
          {investigation && (
            <div className="col-span-2 space-y-1">
              <dt className="text-xs font-medium text-muted-foreground">Investigation</dt>
              <dd>
                <Badge variant={investigation.variant}>{investigation.label}</Badge>
              </dd>
            </div>
          )}
        </dl>
      </CardContent>
    </Card>
  )
}
