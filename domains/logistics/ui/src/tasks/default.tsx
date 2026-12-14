import { useState } from 'react'
import { Badge } from '../components/ui/badge'
import { Button } from '../components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card'
import { Input, Label } from '../components/ui/input'
import { InfoTooltip } from '../components/ui/tooltip'
import type { TaskFormProps } from '../contracts'

export function DefaultTaskForm({ task, rule, domain, executor }: TaskFormProps) {
  const [note, setNote] = useState('')
  const roleLabel = domain.roleLabels[task.requiredRole] ?? task.requiredRole

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <Badge variant="primary">{task.ruleId}</Badge>
          <CardTitle>{rule?.title ?? task.ruleId}</CardTitle>
          <InfoTooltip label={roleLabel} description={`Task ${task.humanTaskId}`} />
        </div>
        <Badge variant="warning">{task.taskType}</Badge>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="space-y-1.5">
          <Label htmlFor={`task-${task.humanTaskId}`}>Comment</Label>
          <Input
            id={`task-${task.humanTaskId}`}
            value={note}
            onValueChange={setNote}
            placeholder="Optional note"
            disabled={executor.pending}
          />
        </div>
        <div className="flex justify-end">
          <Button type="button" size="sm" disabled>
            Submit
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
