import type { CaseDetail } from '@durable-jev/agent-api'
import { type ReactNode, useState } from 'react'
import { Button } from '../components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '../components/ui/dialog'
import { Icon } from '../components/ui/icon'
import { InfoTooltip } from '../components/ui/tooltip'
import { type CaseActionContext, submitIncident, submitRevision } from './action-helpers'

type RevisionItem = CaseDetail['revisions'][number]
type IncidentItem = CaseDetail['incidents'][number]

export function EventSceneDialog({
  title,
  triggerLabel,
  triggerVariant,
  confirmLabel,
  scene,
  disabled,
  defaultOpen = false,
  onConfirm,
  children,
}: {
  title: string
  triggerLabel: string
  triggerVariant: 'outline' | 'accent'
  confirmLabel: string
  scene: Pick<IncidentItem, 'label' | 'situation' | 'outcome'>
  disabled: boolean
  defaultOpen?: boolean
  onConfirm(): void
  children?: ReactNode
}) {
  const [open, setOpen] = useState(defaultOpen)

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button type="button" variant={triggerVariant} size="sm" disabled={disabled}>
            {triggerLabel}
          </Button>
        }
      />
      <DialogContent>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{scene.label}</DialogDescription>
        <div className="mt-4 space-y-3 text-sm">
          <div className="space-y-1">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              What happened
            </h3>
            <p className="leading-relaxed text-foreground">{scene.situation}</p>
          </div>
          <div className="space-y-1">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              When you apply it
            </h3>
            <ul className="list-disc space-y-1 pl-4 text-muted-foreground">
              {scene.outcome.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </div>
          {children}
        </div>
        <div className="mt-5 flex items-center justify-end gap-2">
          <DialogClose>Cancel</DialogClose>
          <Button
            type="button"
            variant="primary"
            size="sm"
            disabled={disabled}
            onClick={() => {
              setOpen(false)
              onConfirm()
            }}
          >
            {confirmLabel}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

function RevisionDialog({
  revision,
  caseId,
  caseRevision,
  ctx,
}: {
  revision: RevisionItem
  caseId: string
  caseRevision: number
  ctx: Pick<CaseActionContext, 'domain' | 'executor' | 'client'>
}) {
  const changesText = revision.changes
    .map((entity) => ctx.domain.changeLabels[entity] ?? entity)
    .join(', ')

  return (
    <EventSceneDialog
      title="Change the order"
      triggerLabel="Change the order"
      triggerVariant="outline"
      confirmLabel="Apply change"
      scene={revision}
      disabled={ctx.executor.pending}
      onConfirm={() => {
        void submitRevision(caseId, revision.index, ctx)
      }}
    >
      <p className="rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
        Data that changes: {changesText || 'order'} · New revision r{caseRevision + 1}
      </p>
    </EventSceneDialog>
  )
}

function nextUnstartedIncident(detail: CaseDetail): IncidentItem | undefined {
  const active = detail.investigations.some(
    (item) =>
      item.status === 'RUNNING' || item.status === 'PROPOSED' || item.status === 'ESCALATED',
  )
  if (active) return undefined
  return detail.incidents[detail.investigations.length]
}

export function BusinessEventsCard({
  detail,
  ctx,
}: {
  detail: CaseDetail
  ctx: Pick<CaseActionContext, 'domain' | 'executor' | 'client'>
}) {
  const unappliedRevisions = detail.revisions.filter((item) => !item.applied)
  const incident = nextUnstartedIncident(detail)

  if (detail.status === 'COMPLETED' || (unappliedRevisions.length === 0 && !incident)) {
    return null
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <Icon name="clipboard" className="text-primary" />
          <CardTitle>Order events</CardTitle>
          <InfoTooltip
            label="Order events"
            description="Apply a scripted order revision or report a business incident for investigation."
          />
        </div>
      </CardHeader>
      <CardContent className="flex flex-wrap gap-2">
        {unappliedRevisions.map((revision) => (
          <RevisionDialog
            key={revision.index}
            revision={revision}
            caseId={detail.caseId}
            caseRevision={detail.caseRevision}
            ctx={ctx}
          />
        ))}
        {incident && (
          <EventSceneDialog
            title="Report an incident"
            triggerLabel="Report an incident"
            triggerVariant="accent"
            confirmLabel="Report incident"
            scene={incident}
            disabled={ctx.executor.pending}
            onConfirm={() => {
              void submitIncident(detail.caseId, incident.index, ctx)
            }}
          />
        )}
      </CardContent>
    </Card>
  )
}
