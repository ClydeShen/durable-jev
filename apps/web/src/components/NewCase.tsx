import { type ReactNode, useEffect, useState } from 'react'
import { api, type EntryFormView } from '../api'
import { capitalised, useDomain } from '../domain-context'
import { EntryFields } from './EntryFields'
import { EntrySummary } from './EntrySummary'
import { type Sample, SamplePicker } from './SamplePicker'

interface Props {
  onSubmit(sampleId: string, entry: object): void
  onCancel(): void
}

interface Draft {
  sample: Sample
  entry: object
}

const startFrom = (sample: Sample | undefined): Draft | undefined =>
  sample && { sample, entry: sample.entry }

function Step({ number, title, children }: { number: number; title: string; children: ReactNode }) {
  return (
    <fieldset className="order-section">
      <legend>
        <span className="order-step" aria-hidden="true">
          {number}
        </span>
        {title}
      </legend>
      {children}
    </fieldset>
  )
}

/** The entry point for a new case: starts from a sample, edits the declared fields, submits. */
export function NewCase({ onSubmit, onCancel }: Props) {
  const { caseName, entryFields } = useDomain()
  const [form, setForm] = useState<EntryFormView>()
  const [failure, setFailure] = useState<string>()
  const [draft, setDraft] = useState<Draft>()

  useEffect(() => {
    api.entryForm().then(
      (loaded) => {
        setForm(loaded)
        setDraft(startFrom(loaded.samples[0]))
      },
      (error: unknown) => setFailure(String(error)),
    )
  }, [])

  return (
    <section className="new-order">
      <header className="case-header">
        <div className="case-title">
          <h2>New {caseName.singular}</h2>
        </div>
      </header>
      {failure && <p className="message">{failure}</p>}
      {form && draft && (
        <form
          className="order-layout"
          onSubmit={(event) => {
            event.preventDefault()
            onSubmit(draft.sample.sampleId, draft.entry)
          }}
        >
          <div className="order-steps">
            <Step number={1} title="Pick a sample">
              <SamplePicker
                samples={form.samples}
                selected={draft.sample.sampleId}
                onSelect={(sample) => setDraft(startFrom(sample))}
              />
            </Step>
            <Step number={2} title={capitalised(caseName.singular)}>
              <EntryFields
                fields={entryFields}
                entry={draft.entry}
                onChange={(entry) => setDraft({ ...draft, entry })}
              />
            </Step>
          </div>
          <EntrySummary
            sampleId={draft.sample.sampleId}
            sample={draft.sample.entry}
            entry={draft.entry}
            fields={entryFields}
            onRestore={() => setDraft(startFrom(draft.sample))}
            onCancel={onCancel}
          />
        </form>
      )}
    </section>
  )
}
