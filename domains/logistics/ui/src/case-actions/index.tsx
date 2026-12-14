import { Badge } from '../components/ui/badge'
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
import type { CaseActionsSlotProps } from '../contracts'

export function CaseActions({ detail, actor, domain, executor }: CaseActionsSlotProps) {
  const statusLabel = domain.statusLabels[detail.status] ?? detail.status

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <Icon name="shield" className="text-accent" />
          <CardTitle>{detail.caseId}</CardTitle>
          <Badge variant="info">{statusLabel}</Badge>
          <InfoTooltip
            label="Order controls"
            description="Completion, proposal decisions, revisions, and business incidents."
          />
        </div>
        <Badge variant="neutral">r{detail.caseRevision}</Badge>
      </CardHeader>
      <CardContent className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <span>{domain.roleLabels[actor.role] ?? actor.role}</span>
          <span>({actor.id})</span>
        </div>
        <Dialog>
          <DialogTrigger
            render={
              <Button type="button" variant="outline" size="sm" disabled={executor.pending}>
                Case details
              </Button>
            }
          />
          <DialogContent>
            <DialogTitle>{detail.caseId}</DialogTitle>
            <DialogDescription>{detail.story}</DialogDescription>
            <div className="mt-4 flex justify-end">
              <DialogClose>Close</DialogClose>
            </div>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  )
}
