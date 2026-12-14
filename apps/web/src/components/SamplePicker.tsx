import type { EntryForm, ViewEntryForm } from '@durable-jev/agent-api'
import { sampleTagsOf } from '@durable-jev/agent-client'
import { Tag } from './chips'

export type Sample = EntryForm['samples'][number]

export function SamplePicker({
  form,
  samples,
  selected,
  onSelect,
}: {
  form: ViewEntryForm
  samples: readonly Sample[]
  selected: string
  onSelect(sample: Sample): void
}) {
  return (
    <div className="sample-cards">
      {samples.map((sample) => (
        <label key={sample.sampleId} className="sample-card">
          <span className="sample-card-head">
            <input
              type="radio"
              name="sample"
              checked={sample.sampleId === selected}
              onChange={() => onSelect(sample)}
            />
            <strong>{sample.sampleId}</strong>
          </span>
          <span className="chips">
            {sampleTagsOf(form, sample.entry).map((tag) => (
              <Tag key={tag}>{tag}</Tag>
            ))}
          </span>
          <span className="sample-story">{sample.story}</span>
        </label>
      ))}
    </div>
  )
}
