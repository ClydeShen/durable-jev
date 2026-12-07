import type { DomainView } from '@durable-jev/agent-api'
import { capitalised, useDomain } from '../domain-context'
import { valueAt } from '../entry-paths'
import { Chip, Tags } from './chips'
import { Field, Fields } from './ui'

interface Props {
  sampleId: string
  sample: object
  entry: object
  fields: DomainView['entryFields']
  onRestore(): void
  onCancel(): void
}

const shown = (value: unknown) => (typeof value === 'string' ? value : JSON.stringify(value))

/** The case as it will be submitted, beside the form, with what changed from the sample. */
export function EntrySummary({ sampleId, sample, entry, fields, onRestore, onCancel }: Props) {
  const name = useDomain().caseName.singular
  const changed = fields
    .filter((field) => shown(valueAt(sample, field.path)) !== shown(valueAt(entry, field.path)))
    .map((field) => field.label)
  return (
    <aside className="order-summary" aria-label={`${capitalised(name)} summary`}>
      <h3>{capitalised(name)} summary</h3>
      <Fields>
        <Field label="Sample">
          <Chip>{sampleId}</Chip>
        </Field>
        {fields.map((field) => (
          <Field key={field.path} label={field.label}>
            {shown(valueAt(entry, field.path))}
          </Field>
        ))}
        <Field label="Changed">
          {changed.length === 0 ? (
            <span className="muted">Same as the sample</span>
          ) : (
            <span className="order-changes">
              <Tags items={changed} />
              <button type="button" className="link-action" onClick={onRestore}>
                Restore the sample
              </button>
            </span>
          )}
        </Field>
      </Fields>
      <button type="submit" className="order-send">
        Submit {name}
      </button>
      <button type="button" className="secondary" onClick={onCancel}>
        Cancel
      </button>
    </aside>
  )
}
