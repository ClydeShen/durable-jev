import type { CaseDetail } from '@durable-jev/agent-api'
import { type CaseActionContext, submitCompletion } from '../../case-actions/action-helpers'
import { Badge, type BadgeVariant } from '../../components/ui/badge'
import { Button } from '../../components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card'
import { Icon } from '../../components/ui/icon'
import { InfoTooltip } from '../../components/ui/tooltip'
import type { RoleWorkspaceProps } from '../../contracts'
import { buildRoleDecisionContext } from '../../tasks/shared/decision-context'
import { DecisionContextPanel } from '../../tasks/shared/decision-context-view'
import { type RoleWorkspaceFocus, RoleWorkspaceView } from '../../tasks/shared/role-workspace-view'
import { useActionContext } from '../../tasks/shared/task-client'

const focus: RoleWorkspaceFocus = {
  dataRole: 'dispatcher',
  icon: 'check',
  focusLabel: 'Final release',
  focusDescription: 'Releases orders once rule R40 (Release allowed) passes.',
  emptyHint: 'Select an order to review release readiness and dispatch.',
}

const statusVariants: Record<string, BadgeVariant> = {
  READY: 'success',
  COMPLETED: 'success',
  AWAITING_HUMAN: 'warning',
  ON_HOLD: 'warning',
  TECHNICAL_FAILURE: 'destructive',
}

function ReleaseFooter({ detail, ctx }: { detail: CaseDetail; ctx: CaseActionContext }) {
  const completion = ctx.domain.completion
  if (detail.status === 'COMPLETED') {
    const doneLabel = completion?.doneLabel ?? 'Completed'
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
        <span className="text-xs text-muted-foreground">Order dispatched</span>
        <Badge variant="success">
          {!doneLabel.startsWith('✓') && <Icon name="check" className="size-3.5" />}
          <span>{doneLabel}</span>
        </Badge>
      </div>
    )
  }

  if (detail.status === 'READY') {
    const label = completion?.label ?? 'Confirm release'
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
        <span className="text-xs font-medium text-success-text">R40 passed</span>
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
      </div>
    )
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
      <span className="text-xs text-muted-foreground">Release blocked until R40 passes</span>
      <div className="flex flex-wrap gap-1.5">
        {detail.waitingOn.length === 0 ? (
          <Badge variant="warning">Checks failing</Badge>
        ) : (
          detail.waitingOn.map((role) => (
            <Badge key={role} variant="warning">
              {ctx.domain.roleLabels[role] ?? role}
            </Badge>
          ))
        )}
      </div>
    </div>
  )
}

function ReleaseActionCard({
  detail,
  ctx,
  rules,
}: {
  detail: CaseDetail
  ctx: CaseActionContext
  rules: RoleWorkspaceProps['rules']
}) {
  const statusLabel = ctx.domain.statusLabels[detail.status] ?? detail.status
  const statusVariant = statusVariants[detail.status] ?? 'info'
  const context = buildRoleDecisionContext({
    role: 'dispatcher',
    detail,
    domain: ctx.domain,
    rules,
  })

  return (
    <Card>
      <CardHeader className="flex-wrap gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Icon name="check" className="text-primary" />
          <CardTitle>Order release</CardTitle>
          <Badge variant="primary">R40</Badge>
          <InfoTooltip
            label="Order release"
            description="Final dispatch confirmation requires rule R40 (Release allowed) to pass."
          />
        </div>
        <Badge variant={statusVariant}>{statusLabel}</Badge>
      </CardHeader>
      <CardContent className="space-y-4">
        <DecisionContextPanel context={context} />
        <ReleaseFooter detail={detail} ctx={ctx} />
      </CardContent>
    </Card>
  )
}

export function Workspace(props: RoleWorkspaceProps) {
  const ctx = useActionContext(props.actor, props.domain, props.executor)
  const primaryAction = props.detail ? (
    <ReleaseActionCard detail={props.detail} ctx={ctx} rules={props.rules} />
  ) : undefined

  return <RoleWorkspaceView {...props} focus={focus} primaryAction={primaryAction} />
}
