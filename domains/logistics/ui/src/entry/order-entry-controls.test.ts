import type { DomainView, EntryForm, ViewEntryForm } from '@durable-jev/agent-api'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { ActionExecutor, AgentClient } from '../contracts'
import { OrderEntry } from './index'

const form: ViewEntryForm = {
  sections: [
    {
      title: 'Customer and delivery',
      fields: [
        {
          path: 'customerId',
          label: 'Customer',
          type: 'choice',
          choices: [{ value: 'CUS-ACME', label: 'Acme Retail' }],
        },
      ],
    },
  ],
  summary: [{ label: 'Customer', path: 'customerId' }],
  sampleTags: [],
}

const domain: DomainView = {
  domainId: 'logistics',
  coordinatorId: 'order-coordination',
  agentIds: ['order-coordination'],
  caseName: { singular: 'order', plural: 'orders' },
  fieldLabels: {},
  summaryFields: [],
  statusLabels: {},
  roleLabels: { warehouseOperator: 'Warehouse operator' },
  entryForm: form,
  caseFacts: [],
  scopes: {},
  changeLabels: {},
  refusalTexts: {},
  eventTexts: {},
  checkNotes: {},
  operators: { byRole: { warehouseOperator: 'wen' }, initialRole: 'warehouseOperator' },
  evidenceLabels: {},
}

const initialForm: EntryForm = {
  options: {},
  samples: [
    {
      sampleId: 'LOG-001',
      story: 'General cargo',
      entry: { customerId: 'CUS-ACME' },
    },
  ],
}

describe('OrderEntry pending disabled controls', () => {
  it('disables SelectField trigger and form controls when executor.pending is true', () => {
    const executor: ActionExecutor = {
      pending: true,
      clearFeedback: () => undefined,
      run: async (work) => ({ ok: true, data: await work() }),
    }
    const client = {} as AgentClient

    const html = renderToStaticMarkup(
      createElement(OrderEntry, {
        onCreated: () => undefined,
        onCancel: () => undefined,
        executor,
        client,
        domain,
        initialForm,
      }),
    )

    expect(html).toContain('aria-label="Customer"')
    expect(html).toContain('data-slot="select-trigger"')
    expect(html).toContain('data-disabled=""')
    expect(html).toContain('disabled=""')
    expect(html).toContain('Submitting order...')
  })
})
