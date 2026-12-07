import type { EntryForm } from '@durable-jev/agent-api'

export type Sample = EntryForm['samples'][number]

export function SamplePicker({
  samples,
  selected,
  onSelect,
}: {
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
          <span className="sample-story">{sample.story}</span>
        </label>
      ))}
    </div>
  )
}
