import type { ViewEntryForm } from '@durable-jev/agent-api'
import { changedSections, summaryText } from '@durable-jev/agent-client'
import { Badge } from '../components/ui/badge'
import { Button } from '../components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card'
import { Icon } from '../components/ui/icon'
import { InfoTooltip } from '../components/ui/tooltip'

function SummaryValue({ value }: { value: string | string[] }) {
  if (typeof value === 'string') {
    return <dd className="text-sm font-medium text-foreground">{value}</dd>
  }
  return (
    <dd>
      <ol className="flex flex-wrap items-center gap-1.5 text-sm font-medium text-foreground">
        {value.map((place, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: route stops preserve order
          <li key={index} className="inline-flex items-center gap-1.5">
            {index > 0 && <Icon name="arrow-right" className="size-3 text-muted-foreground" />}
            <span>{place}</span>
          </li>
        ))}
      </ol>
    </dd>
  )
}

export function EntrySummary({
  form,
  singularName,
  sampleId,
  sampleEntry,
  entry,
  pending,
  submitError,
  onRestore,
  onCancel,
}: {
  form: ViewEntryForm
  singularName: string
  sampleId: string
  sampleEntry: object
  entry: object
  pending: boolean
  submitError?: string
  onRestore(): void
  onCancel(): void
}) {
  const changed = changedSections(form, sampleEntry, entry)
  const titleLabel = `${singularName.slice(0, 1).toUpperCase()}${singularName.slice(1)} summary`

  return (
    <aside className="lg:sticky lg:top-20 lg:self-start" aria-label={titleLabel}>
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <CardTitle>{titleLabel}</CardTitle>
            <InfoTooltip
              label="Draft comparison"
              description="Tracks sections edited away from the selected sample before submission."
            />
          </div>
          <Badge variant="primary">{sampleId}</Badge>
        </CardHeader>
        <CardContent className="space-y-4">
          <dl className="space-y-3">
            {form.summary.map((row) => (
              <div key={row.label} className="space-y-0.5">
                <dt className="text-xs font-medium tracking-wide text-muted-foreground">
                  {row.label}
                </dt>
                <SummaryValue value={summaryText(form, row, entry)} />
              </div>
            ))}
            <div className="space-y-1.5 border-t border-border pt-3">
              <dt className="text-xs font-medium tracking-wide text-muted-foreground">Changed</dt>
              <dd className="space-y-2">
                {changed.length === 0 ? (
                  <span className="text-xs text-muted-foreground">Same as sample</span>
                ) : (
                  <div className="space-y-2">
                    <div className="flex flex-wrap gap-1.5">
                      {changed.map((sectionTitle) => (
                        <Badge key={sectionTitle} variant="warning">
                          {sectionTitle}
                        </Badge>
                      ))}
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={pending}
                      onClick={onRestore}
                    >
                      <Icon name="refresh" className="size-3.5" />
                      <span>Restore sample</span>
                    </Button>
                  </div>
                )}
              </dd>
            </div>
          </dl>

          {submitError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive-surface px-3 py-2.5 text-xs leading-relaxed text-destructive-text"
            >
              <Icon name="alert" className="mt-0.5 size-3.5 shrink-0" />
              <span>{submitError}</span>
            </div>
          )}

          <div className="flex flex-col gap-2 border-t border-border pt-4">
            <Button type="submit" variant="primary" disabled={pending} className="w-full">
              {pending ? `Submitting ${singularName}...` : `Submit ${singularName}`}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={onCancel}
              className="w-full"
            >
              Cancel
            </Button>
          </div>
        </CardContent>
      </Card>
    </aside>
  )
}
