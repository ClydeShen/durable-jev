import type { ViewEntryForm } from '@durable-jev/agent-api'
import { changedSections, summaryText } from '@durable-jev/agent-client'
import { capitalised, useDomain } from '../domain-context'
import { Chip, Tags } from './chips'
import { Field, Fields } from './ui'

interface Props {
  form: ViewEntryForm
  sampleId: string
  sample: object
  entry: object
  onRestore(): void
  onCancel(): void
}

/** The case as it will be submitted, beside the form, with what changed from the sample. */
export function EntrySummary({ form, sampleId, sample, entry, onRestore, onCancel }: Props) {
  const name = useDomain().caseName.singular
  const changed = changedSections(form, sample, entry)
  return (
    <aside className="order-summary" aria-label={`${capitalised(name)} summary`}>
      <h3>{capitalised(name)} summary</h3>
      <Fields>
        <Field label="Sample">
          <Chip>{sampleId}</Chip>
        </Field>
        {form.summary.map((row) => {
          const text = summaryText(form, row, entry)
          return (
            <Field key={row.label} label={row.label}>
              {typeof text === 'string' ? (
                text
              ) : (
                <ol className="order-route">
                  {text.map((place, index) => (
                    // biome-ignore lint/suspicious/noArrayIndexKey: places repeat and keep their order
                    <li key={index}>{place}</li>
                  ))}
                </ol>
              )}
            </Field>
          )
        })}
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
