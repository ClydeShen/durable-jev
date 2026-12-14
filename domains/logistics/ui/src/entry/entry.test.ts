import type {
  CaseSummary,
  DomainView,
  EntryForm,
  ViewEntryForm,
  ViewEntryInput,
} from '@durable-jev/agent-api'
import {
  AgentApiError,
  changedSections,
  editInput,
  fromTimeInput,
  shownNumber,
  storedNumber,
  summaryText,
  toTimeInput,
  withValue,
} from '@durable-jev/agent-client'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import type { ActionExecutor, AgentClient } from '../contracts'
import { EntrySectionFields } from './entry-fields'
import {
  createOrderDraft,
  restoreOrderDraft,
  submitOrderDraft,
  updateOrderDraft,
} from './entry-state'
import { EntrySummary } from './entry-summary'
import { OrderEntry } from './index'
import { SamplePicker } from './sample-picker'

const declaredForm: ViewEntryForm = {
  sections: [
    {
      title: 'Customer and delivery',
      fields: [
        {
          path: 'customerId',
          label: 'Customer',
          type: 'choice',
          noteLabel: "Customer's delivery restrictions",
          choices: [
            { value: 'CUS-ACME', label: 'Acme Retail', note: 'Dock delivery before 18:00 UTC.' },
            { value: 'CUS-MEDI', label: 'MediCare Labs', note: 'Seal verification required.' },
          ],
        },
        {
          path: 'destinationCountry',
          label: 'Destination country',
          type: 'text',
          required: true,
          uppercase: true,
          pattern: '[A-Z]{2}',
          maxLength: 2,
        },
        {
          path: 'quote.amountCents',
          label: 'Quote',
          type: 'number',
          suffixPath: 'quote.currency',
          scale: 100,
          step: 0.01,
          min: 0,
          required: true,
        },
        { path: 'deliveryWindow.from', label: 'Deliver from (UTC)', type: 'time', required: true },
      ],
    },
    {
      title: 'Cargo',
      repeat: {
        path: 'cargoItems',
        idPath: 'cargoItemId',
        fields: [
          { path: 'description', label: 'Description', type: 'text', multiline: true, wide: true },
          {
            path: 'declaredCategories',
            label: 'Category',
            type: 'tags',
            choices: [
              { value: 'general', label: 'General' },
              { value: 'coldChain', label: 'Cold chain' },
            ],
          },
          {
            path: 'weightGrams',
            label: 'Total weight (kg)',
            type: 'number',
            scale: 1000,
            step: 0.001,
            min: 0.001,
          },
          {
            path: 'temperatureRange.minDeciCelsius',
            toPath: 'temperatureRange.maxDeciCelsius',
            label: 'Temperature range (°C)',
            type: 'range',
            scale: 10,
            step: 0.1,
          },
        ],
      },
    },
    {
      title: 'Legs',
      repeat: {
        path: 'legs',
        idPath: 'legId',
        headline: { fromPath: 'origin', toPath: 'destination' },
        fields: [
          {
            path: 'carrierId',
            label: 'Carrier',
            type: 'choice',
            choices: [
              { value: 'CAR-HARBOUR', label: 'Harbour Haulage' },
              { value: 'CAR-FROST', label: 'FrostLine Logistics' },
            ],
          },
          {
            path: 'vehicleId',
            label: 'Vehicle',
            type: 'choice',
            groupBy: 'carrierId',
            choices: [
              { value: 'VEH-7', label: 'VEH-7', group: 'CAR-HARBOUR' },
              { value: 'VEH-9', label: 'VEH-9 (temperature controlled)', group: 'CAR-FROST' },
            ],
          },
        ],
      },
    },
    {
      title: 'Documents',
      list: {
        path: 'documents',
        titlePath: 'kind',
        titleLabels: { packingList: 'Packing list' },
        tagPath: 'cargoItemId',
        textPath: 'text',
        empty: 'This sample has no documents.',
      },
    },
  ],
  summary: [
    { label: 'Customer', path: 'customerId' },
    {
      label: 'Cargo',
      path: 'cargoItems',
      format: 'count',
      unit: 'item',
      total: { path: 'weightGrams', scale: 1000, unit: 'kg' },
    },
    { label: 'Deliver from', path: 'deliveryWindow.from', format: 'time' },
    { label: 'Quote', path: 'quote.amountCents', format: 'money', currencyPath: 'quote.currency' },
    { label: 'Route', path: 'legs', format: 'route', fromPath: 'origin', toPath: 'destination' },
  ],
  sampleTags: [
    {
      path: 'cargoItems.declaredCategories',
      labels: { general: 'General', coldChain: 'Cold chain' },
    },
    { path: 'legs', minCount: 2, unit: 'leg' },
  ],
}

const sampleDomain: DomainView = {
  domainId: 'logistics',
  coordinatorId: 'order-coordination',
  agentIds: ['order-coordination'],
  caseName: { singular: 'order', plural: 'orders' },
  fieldLabels: {},
  summaryFields: [],
  statusLabels: {},
  roleLabels: { warehouseOperator: 'Warehouse operator' },
  entryForm: declaredForm,
  caseFacts: [],
  scopes: {},
  changeLabels: {},
  refusalTexts: {},
  eventTexts: {},
  checkNotes: {},
  operators: { byRole: { warehouseOperator: 'wen' }, initialRole: 'warehouseOperator' },
  evidenceLabels: {},
}

const formFixture: EntryForm = {
  options: {},
  samples: [
    {
      sampleId: 'LOG-001',
      story: 'General cargo, one leg, complete documents.',
      entry: {
        customerId: 'CUS-ACME',
        destinationCountry: 'AU',
        quote: { amountCents: 185000, currency: 'NZD' },
        deliveryWindow: { from: '2026-11-02T10:00:00Z' },
        cargoItems: [
          {
            cargoItemId: 'ITEM-1',
            description: 'Office chairs',
            declaredCategories: ['general'],
            weightGrams: 360000,
          },
        ],
        legs: [
          {
            legId: 'LEG-1',
            origin: 'Northport Warehouse A',
            destination: 'Central Retail DC',
            carrierId: 'CAR-HARBOUR',
            vehicleId: 'VEH-7',
          },
        ],
        documents: [
          { kind: 'packingList', cargoItemId: 'ITEM-1', text: '20 cartons office chairs.' },
        ],
      },
    },
    {
      sampleId: 'LOG-002',
      story: 'Cold-chain medical cargo across two legs.',
      entry: {
        customerId: 'CUS-MEDI',
        destinationCountry: 'SG',
        quote: { amountCents: 420000, currency: 'NZD' },
        deliveryWindow: { from: '2026-11-03T08:00:00Z' },
        cargoItems: [
          {
            cargoItemId: 'ITEM-1',
            description: 'Vaccines',
            declaredCategories: ['coldChain'],
            weightGrams: 120000,
            temperatureRange: { minDeciCelsius: 20, maxDeciCelsius: 80 },
          },
        ],
        legs: [
          {
            legId: 'LEG-1',
            origin: 'Northport Cold Store',
            destination: 'Auckland Hub',
            carrierId: 'CAR-FROST',
            vehicleId: 'VEH-9',
          },
          {
            legId: 'LEG-2',
            origin: 'Auckland Hub',
            destination: 'Singapore Terminal',
            carrierId: 'CAR-FROST',
            vehicleId: 'VEH-9',
          },
        ],
        documents: [],
      },
    },
  ],
}

function makeExecutor(): ActionExecutor {
  return {
    pending: false,
    clearFeedback: () => undefined,
    run: async (work) => {
      try {
        return { ok: true, data: await work() }
      } catch (failure: unknown) {
        if (failure instanceof AgentApiError) {
          return { ok: false, message: failure.message, reason: failure.reason }
        }
        return { ok: false, message: failure instanceof Error ? failure.message : String(failure) }
      }
    },
  }
}

function makeClient(submitImpl: AgentClient['submitEntry']): AgentClient {
  return { entryForm: async () => formFixture, submitEntry: submitImpl } as unknown as AgentClient
}

describe('logistics order entry', () => {
  it('renders loading and session-missing fallbacks cleanly', () => {
    const noSessionHtml = renderToStaticMarkup(
      createElement(OrderEntry, {
        onCreated: () => undefined,
        onCancel: () => undefined,
        executor: makeExecutor(),
      }),
    )
    expect(noSessionHtml).toContain('New order')
    expect(noSessionHtml).toContain('Order entry requires an active session.')

    const loadingHtml = renderToStaticMarkup(
      createElement(OrderEntry, {
        onCreated: () => undefined,
        onCancel: () => undefined,
        executor: makeExecutor(),
        client: makeClient(async () => ({}) as CaseSummary),
        domain: sampleDomain,
      }),
    )
    expect(loadingHtml).toContain('Loading order form...')
  })

  it('renders samples with tags, all declared sections, notes, and live summary', () => {
    const html = renderToStaticMarkup(
      createElement(OrderEntry, {
        onCreated: () => undefined,
        onCancel: () => undefined,
        executor: makeExecutor(),
        client: makeClient(async () => ({}) as CaseSummary),
        domain: sampleDomain,
        initialForm: formFixture,
      }),
    )
    expect(html).toContain('Pick a sample')
    expect(html).toContain('LOG-001')
    expect(html).toContain('LOG-002')
    expect(html).toContain('General')
    expect(html).toContain('Cold chain')
    expect(html).toContain('2 legs')
    expect(html).toContain('Customer and delivery')
    expect(html).toContain('Customer&#x27;s delivery restrictions')
    expect(html).toContain('Dock delivery before 18:00 UTC.')
    expect(html).toContain('Cargo')
    expect(html).toContain('Legs')
    expect(html).toContain('Northport Warehouse A')
    expect(html).toContain('Central Retail DC')
    expect(html).toContain('Documents')
    expect(html).toContain('Packing list')
    expect(html).toContain('20 cartons office chairs.')
    expect(html).toContain('Order summary')
    expect(html).toContain('1 item, 360 kg in all')
    expect(html).toContain('Same as sample')
  })

  it('renders sample picker selection, temperature range, empty list, and date range inputs', () => {
    const secondSample = formFixture.samples[1]
    if (!secondSample) throw new Error('Missing sample')

    const pickerHtml = renderToStaticMarkup(
      createElement(SamplePicker, {
        form: declaredForm,
        samples: formFixture.samples,
        selectedId: 'LOG-002',
        onSelect: () => undefined,
      }),
    )
    expect(pickerHtml).toContain('LOG-002')
    expect(pickerHtml).toContain('2 legs')

    const cargoSection = declaredForm.sections[1]
    const docsSection = declaredForm.sections[3]
    if (!cargoSection || !docsSection) throw new Error('Missing sections')

    const cargoHtml = renderToStaticMarkup(
      createElement(EntrySectionFields, {
        section: cargoSection,
        entry: secondSample.entry,
        onChange: () => undefined,
      }),
    )
    expect(cargoHtml).toContain('Temperature range (°C)')
    expect(cargoHtml).toContain('value="2"')
    expect(cargoHtml).toContain('value="8"')

    const emptyDocsHtml = renderToStaticMarkup(
      createElement(EntrySectionFields, {
        section: docsSection,
        entry: secondSample.entry,
        onChange: () => undefined,
      }),
    )
    expect(emptyDocsHtml).toContain('This sample has no documents.')

    const dateRangeSection: ViewEntryForm['sections'][number] = {
      title: 'Schedule',
      fields: [{ path: 'from', toPath: 'to', label: 'Window', type: 'range' }],
    }
    const dateRangeHtml = renderToStaticMarkup(
      createElement(EntrySectionFields, {
        section: dateRangeSection,
        entry: { from: '2026-11-02T10:00:00Z', to: '2026-11-02T18:00:00Z' },
        onChange: () => undefined,
      }),
    )
    expect(dateRangeHtml).toContain('type="datetime-local"')
    expect(dateRangeHtml).toContain('2026-11-02T10:00')
    expect(dateRangeHtml).toContain('2026-11-02T18:00')
  })

  it('tracks field edits, grouped choice resets, changed sections, and sample restore', () => {
    const sample = formFixture.samples[0]
    if (!sample) throw new Error('Missing sample')
    const draft = createOrderDraft(sample)
    if (!draft) throw new Error('Missing draft')

    const editedEntry = withValue(draft.entry, 'destinationCountry', 'NZ')
    const editedDraft = updateOrderDraft(draft, editedEntry)
    expect(changedSections(declaredForm, editedDraft.sample.entry, editedDraft.entry)).toEqual([
      'Customer and delivery',
    ])

    const legFields = declaredForm.sections[2]?.repeat?.fields as ViewEntryInput[]
    const carrierField = legFields[0]
    if (!carrierField) throw new Error('Missing carrier field')
    const firstLeg = (editedEntry as { legs: object[] }).legs[0]
    if (!firstLeg) throw new Error('Missing leg')
    expect(editInput(legFields, firstLeg, carrierField, 'CAR-FROST')).toMatchObject({
      carrierId: 'CAR-FROST',
      vehicleId: 'VEH-9',
    })

    expect(shownNumber(185000, 100)).toBe(1850)
    expect(storedNumber(1850.5, 100)).toBe(185050)
    expect(toTimeInput('2026-11-02T10:00:00Z')).toBe('2026-11-02T10:00')
    expect(fromTimeInput('2026-11-02T10:00')).toBe('2026-11-02T10:00:00Z')

    const summaryHtml = renderToStaticMarkup(
      createElement(EntrySummary, {
        form: declaredForm,
        singularName: 'order',
        sampleId: editedDraft.sample.sampleId,
        sampleEntry: editedDraft.sample.entry,
        entry: editedDraft.entry,
        pending: false,
        onRestore: () => undefined,
        onCancel: () => undefined,
      }),
    )
    expect(summaryHtml).toContain('Customer and delivery')
    expect(summaryHtml).toContain('Restore sample')

    const restored = restoreOrderDraft(editedDraft)
    expect(changedSections(declaredForm, restored.sample.entry, restored.entry)).toEqual([])
    const firstRow = declaredForm.summary[0]
    if (!firstRow) throw new Error('Missing summary row')
    expect(summaryText(declaredForm, firstRow, restored.entry)).toBe('Acme Retail')
  })

  it('calls onCreated on accepted submit and preserves draft edits when refused', async () => {
    const sample = formFixture.samples[0]
    if (!sample) throw new Error('Missing sample')
    const baseDraft = createOrderDraft(sample)
    if (!baseDraft) throw new Error('Missing draft')
    const editedDraft = updateOrderDraft(
      baseDraft,
      withValue(baseDraft.entry, 'destinationCountry', 'NZ'),
    )

    const onCreatedAccepted = vi.fn()
    const acceptedClient = makeClient(async (sampleId) => ({
      caseId: 'LOG-009',
      story: `${sampleId} created`,
      status: 'AWAITING_HUMAN',
      caseRevision: 1,
      waitingOn: ['warehouseOperator'],
      updatedAt: '2026-11-02T10:00:00Z',
    }))
    const okResult = await submitOrderDraft({
      client: acceptedClient,
      executor: makeExecutor(),
      draft: editedDraft,
      singularName: 'order',
      onCreated: onCreatedAccepted,
    })
    expect(okResult.ok).toBe(true)
    expect(onCreatedAccepted).toHaveBeenCalledWith('LOG-009')

    const onCreatedRefused = vi.fn()
    const refusedClient = makeClient(async () => {
      throw new AgentApiError('Quote amount must be greater than zero.', 400, 'INVALID_ENTRY')
    })
    const refusedResult = await submitOrderDraft({
      client: refusedClient,
      executor: makeExecutor(),
      draft: editedDraft,
      singularName: 'order',
      onCreated: onCreatedRefused,
    })

    expect(refusedResult).toEqual({
      ok: false,
      message: 'Quote amount must be greater than zero.',
      reason: 'INVALID_ENTRY',
    })
    expect(onCreatedRefused).not.toHaveBeenCalled()
    expect(editedDraft.entry).toMatchObject({ destinationCountry: 'NZ' })

    const refusedSummaryHtml = renderToStaticMarkup(
      createElement(EntrySummary, {
        form: declaredForm,
        singularName: 'order',
        sampleId: editedDraft.sample.sampleId,
        sampleEntry: editedDraft.sample.entry,
        entry: editedDraft.entry,
        pending: false,
        submitError: refusedResult.ok ? undefined : refusedResult.message,
        onRestore: () => undefined,
        onCancel: () => undefined,
      }),
    )
    expect(refusedSummaryHtml).toContain('role="alert"')
    expect(refusedSummaryHtml).toContain('Quote amount must be greater than zero.')
    expect(refusedSummaryHtml).toContain('Restore sample')
  })
})
