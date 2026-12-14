import type { ViewEntryForm, ViewEntryInput } from '@durable-jev/agent-api'
import { valueAt, valuesAt, withValue } from './entry-paths.js'
import { countOf, moneyOf } from './labels.js'

type Sections = ViewEntryForm['sections']
type ChoiceInput = Extract<ViewEntryInput, { type: 'choice' }>
type SummaryRow = ViewEntryForm['summary'][number]
type SampleTag = NonNullable<ViewEntryForm['sampleTags']>[number]

export type GridCell =
  | { kind: 'field'; field: ViewEntryInput }
  | { kind: 'note'; label: string; text: string }

export const toTimeInput = (timestamp: string): string => timestamp.slice(0, 16)
export const fromTimeInput = (value: string): string => `${value}:00Z`
export const shownNumber = (stored: number, scale = 1): number => stored / scale
export const storedNumber = (shown: number, scale = 1): number => Math.round(shown * scale)

export function editInput<T extends object>(
  fields: readonly ViewEntryInput[],
  item: T,
  field: ViewEntryInput,
  value: unknown,
): T {
  return fields.reduce<T>(
    (edited, other) => {
      if (other.type !== 'choice' || other.groupBy !== field.path) return edited
      const first = other.choices.find((choice) => choice.group === value)
      return first ? withValue(edited, other.path, first.value) : edited
    },
    withValue(item, field.path, value),
  )
}

export function choicesShown(
  input: ChoiceInput,
  item: object,
  current: string,
): ChoiceInput['choices'] {
  const offered = input.groupBy
    ? input.choices.filter((choice) => choice.group === valueAt(item, input.groupBy ?? ''))
    : input.choices
  const held = offered.find((choice) => choice.value === current)
  if (!held) return [{ value: current, label: current }, ...offered]
  return input.currentFirst ? [held, ...offered.filter((choice) => choice !== held)] : offered
}

export function gridCells(fields: readonly ViewEntryInput[], item: object): GridCell[] {
  const notes = fields.flatMap((field): GridCell[] => {
    if (field.type !== 'choice' || !field.noteLabel) return []
    const text = field.choices.find((choice) => choice.value === valueAt(item, field.path))?.note
    return text ? [{ kind: 'note', label: field.noteLabel, text }] : []
  })
  return [...fields.map((field): GridCell => ({ kind: 'field', field })), ...notes]
}

const utcTime = (timestamp: string): string =>
  new Date(timestamp).toLocaleString('en-GB', {
    timeZone: 'UTC',
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })

const topInputs = (sections: Sections): ViewEntryInput[] =>
  sections.flatMap((section) => section.fields ?? [])

function choiceLabel(sections: Sections, path: string, value: unknown): string {
  const input = topInputs(sections).find((field) => field.path === path)
  const choice =
    input && 'choices' in input ? input.choices.find((item) => item.value === value) : undefined
  return choice?.label ?? String(value ?? '')
}

function countSummary(value: unknown, row: SummaryRow): string {
  const items = Array.isArray(value) ? value : []
  const total = row.total
  if (!total) return countOf(items.length, row.unit ?? '')
  const sum = items.reduce((all, item) => all + Number(valueAt(item, total.path)), 0) / total.scale
  return `${countOf(items.length, row.unit ?? '')}, ${sum} ${total.unit} in all`
}

function routeSummary(value: unknown, row: SummaryRow): string[] {
  const items = Array.isArray(value) ? value : []
  return [
    String(valueAt(items[0], row.fromPath ?? '') ?? ''),
    ...items.map((item) => String(valueAt(item, row.toPath ?? '') ?? '')),
  ]
}

export function summaryText(
  form: ViewEntryForm,
  row: SummaryRow,
  entry: object,
): string | string[] {
  const value = valueAt(entry, row.path)
  switch (row.format) {
    case 'time':
      return `${utcTime(String(value))} UTC`
    case 'money':
      return moneyOf(
        Number(value),
        String(valueAt(entry, row.currencyPath ?? '') ?? '') || undefined,
      )
    case 'count':
      return countSummary(value, row)
    case 'route':
      return routeSummary(value, row)
    default:
      return choiceLabel(form.sections, row.path, value)
  }
}

function sectionSnapshot(section: Sections[number], from: object): string {
  const values = section.repeat
    ? valueAt(from, section.repeat.path)
    : (section.fields ?? []).flatMap((field) => [
        valueAt(from, field.path),
        field.type === 'range' ? valueAt(from, field.toPath) : undefined,
      ])
  return JSON.stringify(values)
}

export function changedSections(form: ViewEntryForm, sample: object, entry: object): string[] {
  return form.sections
    .filter(
      (section) =>
        !section.list && sectionSnapshot(section, sample) !== sectionSnapshot(section, entry),
    )
    .map((section) => section.title)
}

function tagsForRule(tag: SampleTag, entry: object): string[] {
  if (tag.minCount !== undefined) {
    const count = valueAt(entry, tag.path)
    const length = Array.isArray(count) ? count.length : 0
    return length >= tag.minCount ? [countOf(length, tag.unit ?? '')] : []
  }
  const labels = tag.labels ?? {}
  return [...new Set(valuesAt(entry, tag.path).map(String))].flatMap((value) =>
    labels[value] ? [labels[value]] : [],
  )
}

export function sampleTagsOf(form: ViewEntryForm, entry: object): string[] {
  return (form.sampleTags ?? []).flatMap((tag) => tagsForRule(tag, entry))
}
