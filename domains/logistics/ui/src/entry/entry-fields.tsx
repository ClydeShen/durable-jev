import type { ViewEntryForm, ViewEntryInput } from '@durable-jev/agent-api'
import {
  choicesShown,
  editInput,
  fromTimeInput,
  gridCells,
  shownNumber,
  storedNumber,
  toTimeInput,
  valueAt,
  withValue,
} from '@durable-jev/agent-client'
import { Checkbox, CheckboxIndicator } from '@ui-sdk/react/checkbox'
import { useId } from 'react'
import { Badge } from '../components/ui/badge'
import { Icon } from '../components/ui/icon'
import { Input, Label, Textarea } from '../components/ui/input'
import { SelectField } from '../components/ui/select'
import { cn } from '../lib/cn'

type EntrySection = ViewEntryForm['sections'][number]

function TagsField({
  input,
  selected,
  disabled,
  onChange,
}: {
  input: Extract<ViewEntryInput, { type: 'tags' }>
  selected: readonly string[]
  disabled?: boolean
  onChange(next: string[]): void
}) {
  const groupId = useId()
  return (
    <fieldset className="space-y-2 sm:col-span-2">
      <legend className="text-xs font-medium tracking-wide text-muted-foreground">
        {input.label}
      </legend>
      <div className="flex flex-wrap gap-2">
        {input.choices.map((choice) => {
          const checked = selected.includes(choice.value)
          const locked = checked && selected.length === 1
          const controlId = `${groupId}-${choice.value}`
          return (
            <label
              key={choice.value}
              htmlFor={controlId}
              className={cn(
                'inline-flex min-h-8 cursor-pointer items-center gap-2 rounded-md border px-3 py-1 text-xs font-medium transition-colors duration-150',
                checked
                  ? 'border-primary bg-info-surface text-info-text'
                  : 'border-border bg-card text-foreground hover:bg-muted',
                (disabled || locked) && 'opacity-70',
              )}
            >
              <Checkbox
                id={controlId}
                checked={checked}
                disabled={disabled || locked}
                onCheckedChange={(nextChecked) => {
                  onChange(
                    nextChecked
                      ? [...selected, choice.value]
                      : selected.filter((item) => item !== choice.value),
                  )
                }}
                className="inline-flex size-4 items-center justify-center rounded border border-input bg-card data-[checked]:border-primary data-[checked]:bg-primary data-[checked]:text-primary-foreground"
              >
                <CheckboxIndicator>
                  <Icon name="check" className="size-3" />
                </CheckboxIndicator>
              </Checkbox>
              <span>{choice.label}</span>
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}

function RangeBoundInput({
  id,
  ariaLabel,
  rawValue,
  scale,
  step,
  disabled,
  onCommit,
}: {
  id: string
  ariaLabel: string
  rawValue: unknown
  scale?: number
  step?: number
  disabled?: boolean
  onCommit(next: unknown): void
}) {
  if (typeof rawValue === 'string') {
    return (
      <Input
        id={id}
        type="datetime-local"
        aria-label={ariaLabel}
        value={toTimeInput(rawValue)}
        disabled={disabled}
        onValueChange={(next) => onCommit(next ? fromTimeInput(next) : '')}
      />
    )
  }
  return (
    <Input
      id={id}
      type="number"
      step={step}
      aria-label={ariaLabel}
      value={String(shownNumber(Number(rawValue ?? 0), scale))}
      disabled={disabled}
      onValueChange={(next) => {
        const parsed = Number(next)
        if (Number.isFinite(parsed)) onCommit(storedNumber(parsed, scale))
      }}
    />
  )
}

function RangeField({
  controlId,
  input,
  item,
  disabled,
  onChange,
}: {
  controlId: string
  input: Extract<ViewEntryInput, { type: 'range' }>
  item: object
  disabled?: boolean
  onChange(next: object): void
}) {
  return (
    <div className="flex items-center gap-2">
      <RangeBoundInput
        id={controlId}
        ariaLabel={`${input.label} lowest`}
        rawValue={valueAt(item, input.path)}
        scale={input.scale}
        step={input.step}
        disabled={disabled}
        onCommit={(next) => onChange(withValue(item, input.path, next))}
      />
      <span className="shrink-0 text-xs text-muted-foreground">to</span>
      <RangeBoundInput
        id={`${controlId}-to`}
        ariaLabel={`${input.label} highest`}
        rawValue={valueAt(item, input.toPath)}
        scale={input.scale}
        step={input.step}
        disabled={disabled}
        onCommit={(next) => onChange(withValue(item, input.toPath, next))}
      />
    </div>
  )
}

function ScalarControl({
  controlId,
  input,
  item,
  disabled,
  onChange,
}: {
  controlId: string
  input: Exclude<ViewEntryInput, { type: 'tags' | 'range' }>
  item: object
  disabled?: boolean
  onChange(value: unknown): void
}) {
  const value = valueAt(item, input.path)
  if (input.type === 'choice') {
    const current = String(value ?? '')
    return (
      <SelectField
        ariaLabel={input.label}
        value={current}
        options={choicesShown(input, item, current)}
        disabled={disabled}
        onValueChange={onChange}
        className="w-full"
      />
    )
  }
  if (input.type === 'number') {
    return (
      <Input
        id={controlId}
        type="number"
        min={input.min ?? 0}
        step={input.step}
        required={input.required}
        disabled={disabled}
        value={String(shownNumber(Number(value ?? 0), input.scale))}
        onValueChange={(raw) => {
          const parsed = Number(raw)
          if (Number.isFinite(parsed)) onChange(storedNumber(parsed, input.scale))
        }}
      />
    )
  }
  if (input.type === 'time') {
    return (
      <Input
        id={controlId}
        type="datetime-local"
        required={input.required}
        disabled={disabled}
        value={toTimeInput(String(value ?? ''))}
        onValueChange={(raw) => onChange(raw ? fromTimeInput(raw) : '')}
      />
    )
  }
  if (input.multiline) {
    return (
      <Textarea
        id={controlId}
        rows={2}
        disabled={disabled}
        value={String(value ?? '')}
        onValueChange={onChange}
      />
    )
  }
  return (
    <Input
      id={controlId}
      required={input.required}
      pattern={input.pattern}
      maxLength={input.maxLength}
      disabled={disabled}
      value={String(value ?? '')}
      onValueChange={(raw) => onChange(input.uppercase ? raw.toUpperCase() : raw)}
    />
  )
}

function fieldLabelText(field: ViewEntryInput, item: object): string {
  if (field.type !== 'number' || !field.suffixPath) return field.label
  const unit = valueAt(item, field.suffixPath)
  return unit ? `${field.label} (${String(unit)})` : field.label
}

function FieldCell({
  prefix,
  field,
  fields,
  item,
  disabled,
  onChange,
}: {
  prefix: string
  field: ViewEntryInput
  fields: readonly ViewEntryInput[]
  item: object
  disabled?: boolean
  onChange(item: object): void
}) {
  const commit = (nextValue: unknown) => onChange(editInput(fields, item, field, nextValue))
  if (field.type === 'tags') {
    const rawTags = valueAt(item, field.path)
    const selected = Array.isArray(rawTags) ? rawTags.map(String) : []
    return <TagsField input={field} selected={selected} disabled={disabled} onChange={commit} />
  }
  const controlId = `${prefix}-${field.path}`
  if (field.type === 'range') {
    if (valueAt(item, field.path) === undefined) return null
    return (
      <div className={cn('space-y-1.5', field.wide && 'sm:col-span-2')}>
        <Label htmlFor={controlId}>{field.label}</Label>
        <RangeField
          controlId={controlId}
          input={field}
          item={item}
          disabled={disabled}
          onChange={onChange}
        />
      </div>
    )
  }
  return (
    <div className={cn('space-y-1.5', field.wide && 'sm:col-span-2')}>
      <Label htmlFor={controlId}>{fieldLabelText(field, item)}</Label>
      <ScalarControl
        controlId={controlId}
        input={field}
        item={item}
        disabled={disabled}
        onChange={commit}
      />
    </div>
  )
}

function EntryFieldGrid({
  fields,
  item,
  disabled,
  onChange,
}: {
  fields: readonly ViewEntryInput[]
  item: object
  disabled?: boolean
  onChange(item: object): void
}) {
  const prefix = useId()
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {gridCells(fields, item).map((cell) =>
        cell.kind === 'field' ? (
          <FieldCell
            key={cell.field.path}
            prefix={prefix}
            field={cell.field}
            fields={fields}
            item={item}
            disabled={disabled}
            onChange={onChange}
          />
        ) : (
          <div
            key={cell.label}
            className="rounded-md border border-border bg-secondary/60 px-3.5 py-2.5 text-xs sm:col-span-2"
          >
            <p className="font-medium text-foreground">{cell.label}</p>
            <p className="mt-0.5 leading-relaxed text-muted-foreground">{cell.text}</p>
          </div>
        ),
      )}
    </div>
  )
}

function EntryRepeatCards({
  repeat,
  entry,
  disabled,
  onChange,
}: {
  repeat: NonNullable<EntrySection['repeat']>
  entry: object
  disabled?: boolean
  onChange(entry: object): void
}) {
  const items = (valueAt(entry, repeat.path) as object[] | undefined) ?? []
  const { headline } = repeat
  return (
    <ul className="space-y-4">
      {items.map((item, index) => {
        const itemId = String(valueAt(item, repeat.idPath))
        return (
          <li
            key={itemId}
            className="space-y-4 rounded-lg border border-border bg-secondary/30 p-4"
          >
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="neutral">{itemId}</Badge>
              {headline && (
                <span className="inline-flex items-center gap-1.5 text-sm font-medium text-foreground">
                  <span>{String(valueAt(item, headline.fromPath))}</span>
                  <Icon name="arrow-right" className="size-3.5 text-muted-foreground" />
                  <span>{String(valueAt(item, headline.toPath))}</span>
                </span>
              )}
            </div>
            <EntryFieldGrid
              fields={repeat.fields}
              item={item}
              disabled={disabled}
              onChange={(nextItem) =>
                onChange(
                  withValue(
                    entry,
                    repeat.path,
                    items.map((other, at) => (at === index ? nextItem : other)),
                  ),
                )
              }
            />
          </li>
        )
      })}
    </ul>
  )
}

function EntryReadOnlyList({
  list,
  entry,
}: {
  list: NonNullable<EntrySection['list']>
  entry: object
}) {
  const items = (valueAt(entry, list.path) as object[] | undefined) ?? []
  if (items.length === 0) {
    return <p className="text-sm text-muted-foreground">{list.empty}</p>
  }
  return (
    <ul className="divide-y divide-border rounded-md border border-border bg-card">
      {items.map((item, index) => {
        const rawTitle = String(valueAt(item, list.titlePath))
        const title = list.titleLabels?.[rawTitle] ?? rawTitle
        const tag = valueAt(item, list.tagPath)
        const text = String(valueAt(item, list.textPath))
        return (
          // biome-ignore lint/suspicious/noArrayIndexKey: read-only list preserves sample order
          <li key={index} className="space-y-1 px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-foreground">{title}</span>
              {tag !== undefined && <Badge variant="neutral">{String(tag)}</Badge>}
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">{text}</p>
          </li>
        )
      })}
    </ul>
  )
}

export function EntrySectionFields({
  section,
  entry,
  disabled,
  onChange,
}: {
  section: EntrySection
  entry: object
  disabled?: boolean
  onChange(entry: object): void
}) {
  return (
    <>
      {section.fields && (
        <EntryFieldGrid
          fields={section.fields}
          item={entry}
          disabled={disabled}
          onChange={onChange}
        />
      )}
      {section.repeat && (
        <EntryRepeatCards
          repeat={section.repeat}
          entry={entry}
          disabled={disabled}
          onChange={onChange}
        />
      )}
      {section.list && <EntryReadOnlyList list={section.list} entry={entry} />}
    </>
  )
}
