import type { ViewEntryForm, ViewEntryInput } from '@durable-jev/agent-api'
import { editInput, fromTimeInput, shownNumber, storedNumber, toTimeInput } from '../entry-form'
import { valueAt, withValue } from '../entry-paths'
import { Chip } from './chips'

type Section = ViewEntryForm['sections'][number]
type ChoiceInput = Extract<ViewEntryInput, { type: 'choice' }>

function Tags({
  input,
  selected,
  onChange,
}: {
  input: Extract<ViewEntryInput, { type: 'tags' }>
  selected: readonly string[]
  onChange(selected: string[]): void
}) {
  return (
    <fieldset className="order-input order-choices">
      <legend className="field-label">{input.label}</legend>
      {input.choices.map((choice) => {
        const checked = selected.includes(choice.value)
        return (
          <label key={choice.value} className="order-toggle">
            <input
              type="checkbox"
              checked={checked}
              disabled={checked && selected.length === 1}
              onChange={() =>
                onChange(
                  checked
                    ? selected.filter((other) => other !== choice.value)
                    : [...selected, choice.value],
                )
              }
            />
            <span aria-hidden="true">{checked ? '✓' : '+'}</span>
            {choice.label}
          </label>
        )
      })}
    </fieldset>
  )
}

function choicesShown(input: ChoiceInput, item: object, current: string): ChoiceInput['choices'] {
  const offered = input.groupBy
    ? input.choices.filter((choice) => choice.group === valueAt(item, input.groupBy ?? ''))
    : input.choices
  return offered.some((choice) => choice.value === current)
    ? offered
    : [{ value: current, label: current }, ...offered]
}

function Control({
  input,
  item,
  onChange,
}: {
  input: Exclude<ViewEntryInput, { type: 'tags' }>
  item: object
  onChange(value: unknown): void
}) {
  const value = valueAt(item, input.path)
  switch (input.type) {
    case 'choice':
      return (
        <select value={String(value ?? '')} onChange={(event) => onChange(event.target.value)}>
          {choicesShown(input, item, String(value ?? '')).map((choice) => (
            <option key={choice.value} value={choice.value}>
              {choice.label}
            </option>
          ))}
        </select>
      )
    case 'number':
      return (
        <input
          type="number"
          min={input.min ?? 0}
          step={input.step}
          required={input.required}
          value={shownNumber(Number(value ?? 0), input.scale)}
          onChange={(event) => onChange(storedNumber(Number(event.target.value), input.scale))}
        />
      )
    case 'time':
      return (
        <input
          type="datetime-local"
          required={input.required}
          value={toTimeInput(String(value ?? ''))}
          onChange={(event) => onChange(fromTimeInput(event.target.value))}
        />
      )
    case 'range':
      return null
    default:
      return input.multiline ? (
        <textarea
          rows={2}
          value={String(value ?? '')}
          onChange={(event) => onChange(event.target.value)}
        />
      ) : (
        <input
          required={input.required}
          pattern={input.pattern}
          maxLength={input.maxLength}
          value={String(value ?? '')}
          onChange={(event) =>
            onChange(input.uppercase ? event.target.value.toUpperCase() : event.target.value)
          }
        />
      )
  }
}

function RangeInputs({
  input,
  item,
  onChange,
}: {
  input: Extract<ViewEntryInput, { type: 'range' }>
  item: object
  onChange(next: object): void
}) {
  const edit = (path: string, label: string) => (
    <input
      type="number"
      step={input.step}
      aria-label={label}
      value={shownNumber(Number(valueAt(item, path)), input.scale)}
      onChange={(event) =>
        onChange(withValue(item, path, storedNumber(Number(event.target.value), input.scale)))
      }
    />
  )
  return (
    <span className="order-range">
      {edit(input.path, 'Lowest')}
      to
      {edit(input.toPath, 'Highest')}
    </span>
  )
}

function FieldRow({
  field,
  fields,
  item,
  onChange,
}: {
  field: ViewEntryInput
  fields: readonly ViewEntryInput[]
  item: object
  onChange(item: object): void
}) {
  if (field.type === 'tags') {
    return (
      <Tags
        input={field}
        selected={(valueAt(item, field.path) as string[] | undefined) ?? []}
        onChange={(next) => onChange(editInput(fields, item, field, next))}
      />
    )
  }
  if (field.type === 'range' && valueAt(item, field.path) === undefined) return null
  const note =
    field.type === 'choice' && field.noteLabel
      ? field.choices.find((choice) => choice.value === valueAt(item, field.path))?.note
      : undefined
  const suffix =
    field.type === 'number' && field.suffixPath ? valueAt(item, field.suffixPath) : undefined
  return (
    <>
      {/* biome-ignore lint/a11y/noLabelWithoutControl: the control is the child passed in */}
      <label className={field.wide ? 'order-input wide' : 'order-input'}>
        <span className="field-label">
          {suffix ? `${field.label} (${String(suffix)})` : field.label}
        </span>
        {field.type === 'range' ? (
          <RangeInputs input={field} item={item} onChange={onChange} />
        ) : (
          <Control
            input={field}
            item={item}
            onChange={(value) => onChange(editInput(fields, item, field, value))}
          />
        )}
      </label>
      {note && field.type === 'choice' && (
        <p className="order-note wide">
          {field.noteLabel}: {note}
        </p>
      )}
    </>
  )
}

function InputFields({
  fields,
  item,
  onChange,
}: {
  fields: readonly ViewEntryInput[]
  item: object
  onChange(item: object): void
}) {
  return (
    <div className="order-grid">
      {fields.map((field) => (
        <FieldRow key={field.path} field={field} fields={fields} item={item} onChange={onChange} />
      ))}
    </div>
  )
}

function Repeat({
  repeat,
  entry,
  onChange,
}: {
  repeat: NonNullable<Section['repeat']>
  entry: object
  onChange(entry: object): void
}) {
  const items = (valueAt(entry, repeat.path) as object[] | undefined) ?? []
  const { headline } = repeat
  return (
    <ul className="order-cards">
      {items.map((item, index) => (
        <li key={String(valueAt(item, repeat.idPath))} className="order-card">
          {headline ? (
            <span className="order-card-head">
              <Chip>{String(valueAt(item, repeat.idPath))}</Chip>
              <span className="order-card-route">
                {String(valueAt(item, headline.fromPath))}
                <span aria-hidden="true">→</span>
                {String(valueAt(item, headline.toPath))}
              </span>
            </span>
          ) : (
            <Chip>{String(valueAt(item, repeat.idPath))}</Chip>
          )}
          <InputFields
            fields={repeat.fields}
            item={item}
            onChange={(next) =>
              onChange(
                withValue(
                  entry,
                  repeat.path,
                  items.map((other, at) => (at === index ? next : other)),
                ),
              )
            }
          />
        </li>
      ))}
    </ul>
  )
}

function Listing({ list, entry }: { list: NonNullable<Section['list']>; entry: object }) {
  const items = (valueAt(entry, list.path) as object[] | undefined) ?? []
  if (items.length === 0) return <p className="muted">{list.empty}</p>
  return (
    <ul className="order-documents">
      {items.map((item, index) => {
        const title = String(valueAt(item, list.titlePath))
        const tag = valueAt(item, list.tagPath)
        return (
          // biome-ignore lint/suspicious/noArrayIndexKey: the list is read-only and never reordered
          <li key={index}>
            <strong>{list.titleLabels?.[title] ?? title}</strong>
            {tag !== undefined && <Chip>{String(tag)}</Chip>}
            <span className="muted">{String(valueAt(item, list.textPath))}</span>
          </li>
        )
      })}
    </ul>
  )
}

/** The inputs one section of the domain's entry form declares, over the case data entered. */
export function EntrySectionFields({
  section,
  entry,
  onChange,
}: {
  section: Section
  entry: object
  onChange(entry: object): void
}) {
  return (
    <>
      {section.fields && <InputFields fields={section.fields} item={entry} onChange={onChange} />}
      {section.repeat && <Repeat repeat={section.repeat} entry={entry} onChange={onChange} />}
      {section.list && <Listing list={section.list} entry={entry} />}
    </>
  )
}
