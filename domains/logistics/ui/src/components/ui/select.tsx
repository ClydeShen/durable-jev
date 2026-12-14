import {
  Select,
  SelectContent,
  SelectItem,
  SelectItemIndicator,
  SelectItemText,
  SelectTrigger,
  SelectValue,
} from '@ui-sdk/react/select'
import { cn } from '../../lib/cn'
import { Icon } from './icon'

export interface SelectOption {
  readonly value: string
  readonly label: string
}

export function SelectField({
  value,
  onValueChange,
  options,
  placeholder,
  ariaLabel,
  disabled,
  className,
}: {
  value?: string
  onValueChange(value: string): void
  options: readonly SelectOption[]
  placeholder?: string
  ariaLabel: string
  disabled?: boolean
  className?: string
}) {
  return (
    <Select
      value={value ?? null}
      disabled={disabled}
      onValueChange={(next) => {
        if (next !== null) onValueChange(next)
      }}
    >
      <SelectTrigger
        aria-label={ariaLabel}
        className={cn(
          'inline-flex min-h-9 cursor-pointer items-center justify-between gap-2 rounded-md border border-input bg-card px-3 py-1.5 text-sm text-foreground transition-colors duration-150',
          'hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50',
          className,
        )}
      >
        <SelectValue placeholder={placeholder} className="truncate" />
        <Icon name="chevron-down" className="size-3.5 text-muted-foreground" />
      </SelectTrigger>
      <SelectContent
        sideOffset={4}
        className="z-50 max-h-64 min-w-52 overflow-y-auto rounded-md border border-border bg-popover p-1 text-popover-foreground shadow-lg"
      >
        {options.map((option) => (
          <SelectItem
            key={option.value}
            value={option.value}
            label={option.label}
            className="flex min-h-8 cursor-pointer items-center justify-between gap-2 rounded-sm px-2.5 py-1.5 text-sm outline-none transition-colors duration-100 data-[highlighted]:bg-muted data-[selected]:font-medium"
          >
            <SelectItemText>{option.label}</SelectItemText>
            <SelectItemIndicator>
              <Icon name="check" className="size-3.5 text-primary" />
            </SelectItemIndicator>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
