import type { DomainView, EntryForm, ViewEntryForm } from '@durable-jev/agent-api'
import { useCallback, useEffect, useState } from 'react'
import { Badge } from '../components/ui/badge'
import { Button } from '../components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card'
import { Icon } from '../components/ui/icon'
import { InfoTooltip } from '../components/ui/tooltip'
import type { AgentClient, EntrySlotProps, SessionState } from '../contracts'
import { useSession } from '../session'
import { EntrySectionFields } from './entry-fields'
import {
  createOrderDraft,
  type OrderDraft,
  restoreOrderDraft,
  submitOrderDraft,
  updateOrderDraft,
} from './entry-state'
import { EntrySummary } from './entry-summary'
import { SamplePicker } from './sample-picker'

export interface OrderEntryProps extends EntrySlotProps {
  client?: AgentClient
  domain?: DomainView
  initialForm?: EntryForm
}

function readOptionalSession(): SessionState | undefined {
  try {
    // biome-ignore lint/correctness/useHookAtTopLevel: fallback when rendered outside SessionProvider
    return useSession()
  } catch {
    return undefined
  }
}

function EntrySectionCard({
  stepNumber,
  title,
  hint,
  children,
}: {
  stepNumber: number
  title: string
  hint?: string
  children: React.ReactNode
}) {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2.5">
          <Badge variant="neutral">{stepNumber}</Badge>
          <CardTitle>{title}</CardTitle>
          {hint && <InfoTooltip label={title} description={hint} />}
        </div>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  )
}

function EntryHeaderCard({
  singularName,
  onCancel,
  pending,
  children,
}: {
  singularName: string
  onCancel(): void
  pending?: boolean
  children: React.ReactNode
}) {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <Icon name="package" className="text-primary" />
          <CardTitle>{`New ${singularName}`}</CardTitle>
          <InfoTooltip
            label="Order entry"
            description="Select a sample baseline, edit declared fields, and submit for rule evaluation."
          />
        </div>
        <Button type="button" variant="ghost" size="sm" onClick={onCancel} disabled={pending}>
          Cancel
        </Button>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  )
}

function EntryLoadedForm({
  form,
  entryForm,
  draft,
  singularName,
  pending,
  submitError,
  onSelectSample,
  onChangeEntry,
  onRestore,
  onCancel,
  onSubmit,
}: {
  form: EntryForm
  entryForm: ViewEntryForm
  draft: OrderDraft
  singularName: string
  pending: boolean
  submitError?: string
  onSelectSample(sample: EntryForm['samples'][number]): void
  onChangeEntry(entry: object): void
  onRestore(): void
  onCancel(): void
  onSubmit(): void
}) {
  return (
    <form
      className="space-y-5"
      onSubmit={(event) => {
        event.preventDefault()
        onSubmit()
      }}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Icon name="package" className="size-5 text-primary" />
          <h2 className="text-lg font-semibold tracking-tight text-foreground">
            {`New ${singularName}`}
          </h2>
          <InfoTooltip
            label="Order entry"
            description="Select a sample baseline, edit declared fields, and submit for rule evaluation."
          />
        </div>
        <Button type="button" variant="ghost" size="sm" onClick={onCancel} disabled={pending}>
          Cancel
        </Button>
      </div>
      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-5">
          <EntrySectionCard
            stepNumber={1}
            title="Pick a sample"
            hint="Choose a starting sample before editing declared order fields."
          >
            <SamplePicker
              form={entryForm}
              samples={form.samples}
              selectedId={draft.sample.sampleId}
              disabled={pending}
              onSelect={onSelectSample}
            />
          </EntrySectionCard>
          {entryForm.sections.map((section, index) => (
            <EntrySectionCard
              key={section.title}
              stepNumber={index + 2}
              title={section.title}
              hint={section.hint}
            >
              <EntrySectionFields
                section={section}
                entry={draft.entry}
                disabled={pending}
                onChange={onChangeEntry}
              />
            </EntrySectionCard>
          ))}
        </div>
        <EntrySummary
          form={entryForm}
          singularName={singularName}
          sampleId={draft.sample.sampleId}
          sampleEntry={draft.sample.entry}
          entry={draft.entry}
          pending={pending}
          submitError={submitError}
          onRestore={onRestore}
          onCancel={onCancel}
        />
      </div>
    </form>
  )
}

export function OrderEntry({
  onCreated,
  onCancel,
  executor,
  client: clientProp,
  domain: domainProp,
  initialForm,
}: OrderEntryProps) {
  const session = readOptionalSession()
  const client = clientProp ?? session?.client
  const domain = domainProp ?? session?.domain
  const singularName = domain?.caseName.singular ?? 'order'
  const entryForm = domain?.entryForm

  const [form, setForm] = useState<EntryForm | undefined>(initialForm)
  const [draft, setDraft] = useState<OrderDraft | undefined>(() =>
    createOrderDraft(initialForm?.samples[0]),
  )
  const [loading, setLoading] = useState(!initialForm && Boolean(client))
  const [loadError, setLoadError] = useState<string>()
  const [submitError, setSubmitError] = useState<string>()

  const loadForm = useCallback(() => {
    if (!client) return undefined
    let active = true
    setLoading(true)
    setLoadError(undefined)
    void client
      .entryForm()
      .then((loaded) => {
        if (!active) return
        setForm(loaded)
        setDraft(createOrderDraft(loaded.samples[0]))
      })
      .catch((failure: unknown) => {
        if (!active) return
        setLoadError(failure instanceof Error ? failure.message : String(failure))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [client])

  useEffect(() => {
    if (initialForm || !client) return undefined
    return loadForm()
  }, [initialForm, client, loadForm])

  if (!client || !domain) {
    return (
      <EntryHeaderCard singularName={singularName} onCancel={onCancel}>
        <p className="text-sm text-muted-foreground">Order entry requires an active session.</p>
      </EntryHeaderCard>
    )
  }

  if (loading) {
    return (
      <EntryHeaderCard singularName={singularName} onCancel={onCancel}>
        <div className="flex items-center gap-2.5 text-sm text-muted-foreground">
          <Icon name="refresh" className="animate-spin text-primary" />
          <span>Loading order form...</span>
        </div>
      </EntryHeaderCard>
    )
  }

  if (loadError) {
    return (
      <EntryHeaderCard singularName={singularName} onCancel={onCancel}>
        <div className="space-y-3">
          <div
            role="alert"
            className="flex items-center gap-2 rounded-md border border-destructive/30 bg-destructive-surface px-3.5 py-2.5 text-sm text-destructive-text"
          >
            <Icon name="alert" className="size-4 shrink-0" />
            <span>{loadError}</span>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={() => loadForm()}>
            <Icon name="refresh" className="size-3.5" />
            <span>Retry</span>
          </Button>
        </div>
      </EntryHeaderCard>
    )
  }

  if (!entryForm || !form || !draft) {
    return (
      <EntryHeaderCard singularName={singularName} onCancel={onCancel}>
        <p className="text-sm text-muted-foreground">No entry form declared for this domain.</p>
      </EntryHeaderCard>
    )
  }

  return (
    <EntryLoadedForm
      form={form}
      entryForm={entryForm}
      draft={draft}
      singularName={singularName}
      pending={executor.pending}
      submitError={submitError}
      onSelectSample={(sample) => {
        setDraft(createOrderDraft(sample))
        setSubmitError(undefined)
      }}
      onChangeEntry={(entry) => {
        setDraft((current) => (current ? updateOrderDraft(current, entry) : current))
        setSubmitError(undefined)
      }}
      onRestore={() => {
        setDraft((current) => (current ? restoreOrderDraft(current) : current))
        setSubmitError(undefined)
      }}
      onCancel={onCancel}
      onSubmit={() => {
        setSubmitError(undefined)
        void submitOrderDraft({
          client,
          executor,
          draft,
          singularName,
          onCreated,
        }).then((result) => {
          if (!result.ok) setSubmitError(result.message)
        })
      }}
    />
  )
}
