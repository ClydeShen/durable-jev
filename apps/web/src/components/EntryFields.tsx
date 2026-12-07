import type { DomainView } from '@durable-jev/agent-api'
import { valueAt, withValue } from '../entry-paths'

type EntryField = DomainView['entryFields'][number]

const toTimeInput = (timestamp: string) => timestamp.slice(0, 16)
const fromTimeInput = (value: string) => `${value}:00Z`

function FieldInput({
  field,
  value,
  onChange,
}: {
  field: EntryField
  value: unknown
  onChange(value: unknown): void
}) {
  if (field.type === 'choice') {
    return (
      <select value={String(value ?? '')} onChange={(event) => onChange(event.target.value)}>
        {field.choices?.map((choice) => (
          <option key={choice} value={choice}>
            {choice}
          </option>
        ))}
      </select>
    )
  }
  if (field.type === 'number') {
    return (
      <input
        type="number"
        min={0}
        required={field.required}
        value={Number(value ?? 0)}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    )
  }
  if (field.type === 'date') {
    return (
      <input
        type="datetime-local"
        required={field.required}
        value={toTimeInput(String(value ?? ''))}
        onChange={(event) => onChange(fromTimeInput(event.target.value))}
      />
    )
  }
  return (
    <input
      required={field.required}
      value={String(value ?? '')}
      onChange={(event) => onChange(event.target.value)}
    />
  )
}

/** The inputs the domain declares for a new case, over the case data being entered. */
export function EntryFields({
  fields,
  entry,
  onChange,
}: {
  fields: readonly EntryField[]
  entry: object
  onChange(entry: object): void
}) {
  return (
    <div className="order-grid">
      {fields.map((field) => (
        // biome-ignore lint/a11y/noLabelWithoutControl: the control is the child passed in
        <label key={field.path} className="order-input">
          <span className="field-label">{field.label}</span>
          <FieldInput
            field={field}
            value={valueAt(entry, field.path)}
            onChange={(value) => onChange(withValue(entry, field.path, value))}
          />
        </label>
      ))}
    </div>
  )
}
