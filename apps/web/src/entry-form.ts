import type { ViewEntryForm, ViewEntryInput } from '@durable-jev/agent-api'
import { valueAt, valuesAt, withValue } from './entry-paths'
import { countOf, moneyOf } from './labels'

type Sections = ViewEntryForm['sections']

export const toTimeInput = (timestamp: string) => timestamp.slice(0, 16)
export const fromTimeInput = (value: string) => `${value}:00Z`
export const shownNumber = (stored: number, scale = 1) => stored / scale
export const storedNumber = (shown: number, scale = 1) => Math.round(shown * scale)

/** Sets one input of an item; inputs grouped by it take the first choice of the new value. */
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

type ChoiceInput = Extract<ViewEntryInput, { type: 'choice' }>

/**
 * The choices a select offers for an item: those of its group, with the current value kept
 * (and listed first when the input declares `currentFirst`, or when it is not among them).
 */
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

export type GridCell =
  | { kind: 'field'; field: ViewEntryInput }
  | { kind: 'note'; label: string; text: string }

/**
 * What a section's grid lays out, in order: every input, then the notes of the selected choices,
 * so a note never splits the inputs into rows of its own.
 */
export function gridCells(fields: readonly ViewEntryInput[], item: object): GridCell[] {
  const notes = fields.flatMap((field): GridCell[] => {
    if (field.type !== 'choice' || !field.noteLabel) return []
    const text = field.choices.find((choice) => choice.value === valueAt(item, field.path))?.note
    return text ? [{ kind: 'note', label: field.noteLabel, text }] : []
  })
  return [...fields.map((field): GridCell => ({ kind: 'field', field })), ...notes]
}

const utcTime = (timestamp: string) =>
  new Date(timestamp).toLocaleString('en-GB', {
    timeZone: 'UTC',
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })

const topInputs = (sections: Sections) => sections.flatMap((section) => section.fields ?? [])

function choiceLabel(sections: Sections, path: string, value: unknown): string {
  const input = topInputs(sections).find((field) => field.path === path)
  const choice =
    input && 'choices' in input ? input.choices.find((item) => item.value === value) : undefined
  return choice?.label ?? String(value ?? '')
}

/** The summary line of one row for the case as entered; a route is a list of places. */
export function summaryText(
  form: ViewEntryForm,
  row: ViewEntryForm['summary'][number],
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
    case 'count': {
      const items = Array.isArray(value) ? value : []
      const total = row.total
      const sum = total
        ? items.reduce((all, item) => all + Number(valueAt(item, total.path)), 0) / total.scale
        : 0
      return `${countOf(items.length, row.unit ?? '')}${total ? `, ${sum} ${total.unit} in all` : ''}`
    }
    case 'route': {
      const items = Array.isArray(value) ? value : []
      return [
        String(valueAt(items[0], row.fromPath ?? '') ?? ''),
        ...items.map((item) => String(valueAt(item, row.toPath ?? '') ?? '')),
      ]
    }
    default:
      return choiceLabel(form.sections, row.path, value)
  }
}

/** The titles of the sections whose values differ between the sample and the entry. */
export function changedSections(form: ViewEntryForm, sample: object, entry: object): string[] {
  const part = (section: Sections[number], from: object) =>
    JSON.stringify(
      section.repeat
        ? valueAt(from, section.repeat.path)
        : (section.fields ?? []).flatMap((field) => [
            valueAt(from, field.path),
            field.type === 'range' ? valueAt(from, field.toPath) : undefined,
          ]),
    )
  return form.sections
    .filter((section) => !section.list && part(section, sample) !== part(section, entry))
    .map((section) => section.title)
}

/** The tags of a sample card: distinct labelled values, or an item count from a minimum. */
export function sampleTagsOf(form: ViewEntryForm, entry: object): string[] {
  return (form.sampleTags ?? []).flatMap((tag) => {
    if (tag.minCount !== undefined) {
      const count = valueAt(entry, tag.path)
      const length = Array.isArray(count) ? count.length : 0
      return length >= tag.minCount ? [countOf(length, tag.unit ?? '')] : []
    }
    const labels = tag.labels ?? {}
    return [...new Set(valuesAt(entry, tag.path).map(String))].flatMap((value) =>
      labels[value] ? [labels[value]] : [],
    )
  })
}
