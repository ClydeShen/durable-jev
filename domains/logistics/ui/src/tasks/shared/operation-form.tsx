import type { Actor, DomainView, HumanTask } from '@durable-jev/agent-api'
import { evidenceLabelOf } from '@durable-jev/agent-client'
import { type ReactNode, useState } from 'react'
import { Button } from '../../components/ui/button'
import { Icon } from '../../components/ui/icon'
import { Input, Label } from '../../components/ui/input'
import type { ActionExecutor } from '../../contracts'
import { useTaskClient } from './task-client'
import { buildOperationDecision, submitTaskDecision } from './task-submission'

export interface CustomEvidenceFieldProps {
  readonly taskId: string
  readonly field: string
  readonly label: string
  readonly value: string
  readonly disabled: boolean
  onValueChange(value: string): void
}

function DefaultEvidenceField({
  taskId,
  field,
  label,
  value,
  disabled,
  onValueChange,
}: CustomEvidenceFieldProps) {
  const inputId = `task-${taskId}-${field}`
  return (
    <div className="space-y-1.5">
      <Label htmlFor={inputId}>
        {label} <span className="font-mono text-[11px] text-muted-foreground">({field})</span>
      </Label>
      <Input id={inputId} value={value} onValueChange={onValueChange} disabled={disabled} />
    </div>
  )
}

export function OperationEvidenceForm({
  task,
  domain,
  actor,
  executor,
  renderCustomField,
}: {
  task: HumanTask
  domain: DomainView
  actor: Actor
  executor: ActionExecutor
  renderCustomField?: (props: CustomEvidenceFieldProps) => ReactNode
}) {
  const client = useTaskClient(domain)
  const [fields, setFields] = useState<Record<string, string>>({})

  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault()
        const decision = buildOperationDecision(fields)
        void submitTaskDecision({
          client,
          executor,
          task,
          actor,
          decision,
          successMessage: `${task.ruleId} completed`,
        })
      }}
    >
      {task.evidenceRequirements.map((field) => {
        const fieldProps: CustomEvidenceFieldProps = {
          taskId: task.humanTaskId,
          field,
          label: evidenceLabelOf(domain.evidenceLabels, field),
          value: fields[field] ?? '',
          disabled: executor.pending,
          onValueChange: (nextValue) => setFields((prev) => ({ ...prev, [field]: nextValue })),
        }
        const custom = renderCustomField?.(fieldProps)
        return custom !== undefined ? (
          <div key={field}>{custom}</div>
        ) : (
          <DefaultEvidenceField key={field} {...fieldProps} />
        )
      })}
      <div className="flex justify-end">
        <Button type="submit" variant="primary" size="sm" disabled={executor.pending}>
          <Icon name="check" className="size-3.5" />
          <span>Complete and submit</span>
        </Button>
      </div>
    </form>
  )
}
