import { Badge } from '../components/ui/badge'
import { Input, Label } from '../components/ui/input'
import { InfoTooltip } from '../components/ui/tooltip'
import type { TaskFormProps } from '../contracts'
import { type CustomEvidenceFieldProps, OperationEvidenceForm } from './shared/operation-form'
import { TaskCardFrame } from './shared/task-card-frame'
import { formatCelsiusPreview, resolveActor } from './shared/task-submission'

function RetestTemperatureField({
  taskId,
  label,
  value,
  disabled,
  onValueChange,
}: CustomEvidenceFieldProps) {
  const inputId = `task-${taskId}-retestDeciCelsius`
  const celsiusPreview = formatCelsiusPreview(value)

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Label htmlFor={inputId}>
            {label}{' '}
            <span className="font-mono text-[11px] text-muted-foreground">(retestDeciCelsius)</span>
          </Label>
          <InfoTooltip
            label="Retest temperature"
            description="Enter tenths of a degree Celsius (for example, 46 equals 4.6 °C)."
          />
        </div>
        {celsiusPreview && <Badge variant="info">{celsiusPreview}</Badge>}
      </div>
      <Input
        id={inputId}
        type="number"
        inputMode="decimal"
        step="1"
        placeholder="e.g. 46 for 4.6 °C"
        value={value}
        disabled={disabled}
        onValueChange={onValueChange}
      />
    </div>
  )
}

export function TaskForm({ task, rule, rules, detail, domain, executor, actor }: TaskFormProps) {
  const resolvedActor = resolveActor(actor, task, domain)

  return (
    <TaskCardFrame task={task} rule={rule} rules={rules} detail={detail} domain={domain}>
      <OperationEvidenceForm
        task={task}
        domain={domain}
        actor={resolvedActor}
        executor={executor}
        renderCustomField={(fieldProps) =>
          fieldProps.field === 'retestDeciCelsius' ? (
            <RetestTemperatureField {...fieldProps} />
          ) : undefined
        }
      />
    </TaskCardFrame>
  )
}
