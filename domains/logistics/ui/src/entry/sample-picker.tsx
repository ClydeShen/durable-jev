import type { ViewEntryForm } from '@durable-jev/agent-api'
import { sampleTagsOf } from '@durable-jev/agent-client'
import { Radio, RadioGroup, RadioIndicator } from '@ui-sdk/react/radio'
import { useId } from 'react'
import { Badge } from '../components/ui/badge'
import { cn } from '../lib/cn'
import type { EntrySample } from './entry-state'

export function SamplePicker({
  form,
  samples,
  selectedId,
  disabled,
  onSelect,
}: {
  form: ViewEntryForm
  samples: readonly EntrySample[]
  selectedId: string
  disabled?: boolean
  onSelect(sample: EntrySample): void
}) {
  const groupId = useId()
  return (
    <RadioGroup
      aria-label="Order samples"
      value={selectedId}
      disabled={disabled}
      onValueChange={(nextId) => {
        const match = samples.find((item) => item.sampleId === nextId)
        if (match) onSelect(match)
      }}
      className="grid gap-3 sm:grid-cols-2"
    >
      {samples.map((sample) => {
        const active = sample.sampleId === selectedId
        const tags = sampleTagsOf(form, sample.entry)
        const controlId = `${groupId}-${sample.sampleId}`
        return (
          <label
            key={sample.sampleId}
            htmlFor={controlId}
            className={cn(
              'flex cursor-pointer flex-col gap-2 rounded-lg border p-3.5 transition-colors duration-150',
              active
                ? 'border-primary bg-info-surface/40 ring-1 ring-primary/30'
                : 'border-border bg-card hover:bg-muted/50',
              disabled && 'pointer-events-none opacity-60',
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Radio
                  id={controlId}
                  value={sample.sampleId}
                  disabled={disabled}
                  className="inline-flex size-4 shrink-0 items-center justify-center rounded-full border border-input bg-card data-[checked]:border-primary"
                >
                  <RadioIndicator className="size-2 rounded-full bg-primary" />
                </Radio>
                <span className="text-sm font-semibold tracking-tight text-foreground">
                  {sample.sampleId}
                </span>
              </div>
              <div className="flex flex-wrap justify-end gap-1">
                {tags.map((tag) => (
                  <Badge key={tag} variant={active ? 'primary' : 'neutral'}>
                    {tag}
                  </Badge>
                ))}
              </div>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">{sample.story}</p>
          </label>
        )
      })}
    </RadioGroup>
  )
}
