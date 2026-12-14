import type { CaseDetail } from '@durable-jev/agent-api'
import { countOf, valueAt } from '@durable-jev/agent-client'
import { Badge, type BadgeVariant } from '../components/ui/badge'
import { Button } from '../components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card'
import { Icon } from '../components/ui/icon'
import { InfoTooltip } from '../components/ui/tooltip'
import { type CaseActionContext, submitCompletion } from './action-helpers'

const caseBadgeVariants: Record<string, BadgeVariant> = {
  READY: 'success',
  COMPLETED: 'success',
  AWAITING_HUMAN: 'warning',
  ON_HOLD: 'warning',
  TECHNICAL_FAILURE: 'destructive',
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

function CompletionControl({ detail, ctx }: { detail: CaseDetail; ctx: CaseActionContext }) {
  const completion = ctx.domain.completion
  if (detail.status === 'COMPLETED') {
    const doneLabel = completion?.doneLabel ?? 'Completed'
    return (
      <Badge variant="success">
        {!doneLabel.startsWith('✓') && <Icon name="check" className="size-3.5" />}
        <span>{doneLabel}</span>
      </Badge>
    )
  }
  if (detail.status !== 'READY') return null

  const label = completion?.label ?? 'Confirm'
  return (
    <Button
      type="button"
      variant="primary"
      size="sm"
      disabled={ctx.executor.pending}
      onClick={() => {
        void submitCompletion(detail.caseId, ctx)
      }}
    >
      <Icon name="check" className="size-3.5" />
      <span>{label}</span>
    </Button>
  )
}

export function CaseSummaryCard({ detail, ctx }: { detail: CaseDetail; ctx: CaseActionContext }) {
  const statusLabel = ctx.domain.statusLabels[detail.status] ?? detail.status
  const statusVariant = caseBadgeVariants[detail.status] ?? 'info'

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
            description="Current status, revision, declared counts, awaiting roles, and completion action."
          />
        </div>
        <CompletionControl detail={detail} ctx={ctx} />
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm leading-relaxed text-muted-foreground">{detail.story}</p>
        <dl className="grid grid-cols-2 gap-3 border-t border-border pt-3 text-sm">
          {ctx.domain.caseFacts.map((fact) => (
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
                    {ctx.domain.roleLabels[role] ?? role}
                  </Badge>
                ))
              )}
            </dd>
          </div>
        </dl>
      </CardContent>
    </Card>
  )
}
