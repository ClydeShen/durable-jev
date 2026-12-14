import type { Actor, CaseDetail, DomainView, Investigation } from '@durable-jev/agent-api'
import { AgentApiError } from '@durable-jev/agent-client'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import type { ActionExecutor, AgentClient } from '../contracts'
import {
  submitCompletion,
  submitIncident,
  submitProposalDecision,
  submitRevision,
} from './action-helpers'
import { EventSceneDialog } from './business-events-card'
import { CaseActions } from './index'

const uiSourceFiles = import.meta.glob<string>(
  ['../*.{ts,tsx}', '../**/*.{ts,tsx}', '!../**/*.test.ts'],
  {
    eager: true,
    query: '?raw',
    import: 'default',
  },
)

const testDomain: DomainView = {
  domainId: 'logistics',
  coordinatorId: 'order-coordination',
  agentIds: ['order-coordination', 'cargo-assurance'],
  caseName: { singular: 'order', plural: 'orders' },
  fieldLabels: { customerId: 'Customer' },
  summaryFields: ['customerId'],
  statusLabels: {
    AWAITING_HUMAN: 'Action required',
    READY: 'Releasable',
    COMPLETED: 'Dispatched',
  },
  roleLabels: {
    transportPlanner: 'Transport planner',
    warehouseOperator: 'Warehouse operator',
    dispatcher: 'Dispatcher',
  },
  caseFacts: [
    { label: 'Cargo', path: 'cargoItems', unit: 'item' },
    { label: 'Legs', path: 'legs' },
  ],
  completion: {
    role: 'dispatcher',
    label: 'Confirm release',
    nextStep: 'confirms release',
    doneLabel: 'Done',
  },
  investigation: {
    deciderRole: 'transportPlanner',
    agentLabel: 'Transport planning agent',
    lead: 'Carrier of {legId} cancelled; planner decides.',
    confirmLabel: 'Confirm reroute',
    nextStep: 'confirms the reroute',
    proposalFields: [
      { path: 'offerId', label: 'Reroute to', format: 'chip' },
      { path: 'carrierId', label: 'Carrier' },
      { path: 'plannedDeparture', label: 'Planned departure', format: 'time' },
      { path: 'extraCostCents', label: 'Extra cost', format: 'money' },
      { path: 'checks', label: 'Rule pre-checks', format: 'checks' },
      { path: 'rationale', label: 'Reasoning', format: 'reasoning' },
    ],
    statusLabels: {
      RUNNING: 'Investigating',
      PROPOSED: 'Awaiting the planner',
      ESCALATED: 'Handed to a person',
      CONFIRMED: 'Reroute confirmed',
      REJECTED: 'Rejected',
      STALE: 'Out of date',
    },
  },
  scopes: {},
  changeLabels: {
    documents: 'documents',
    route: 'route',
  },
  refusalTexts: {},
  eventTexts: {
    'case.completed': { short: 'Released', toast: 'Release confirmed' },
    'investigation.started': { short: 'Started', toast: 'Transport agent investigating' },
    'investigation.confirmed': { short: 'Confirmed', toast: 'Reroute confirmed' },
    'investigation.rejected': { short: 'Rejected', toast: 'Reroute rejected' },
  },
  checkNotes: {},
  operators: {
    byRole: {
      transportPlanner: 'pat',
      warehouseOperator: 'wen',
      dispatcher: 'dee',
    },
    initialRole: 'warehouseOperator',
  },
  evidenceLabels: {},
}

function makeDetail(overrides: Partial<CaseDetail> = {}): CaseDetail {
  return {
    caseId: 'LOG-004',
    story: 'Cold-chain order with one leg.',
    status: 'AWAITING_HUMAN',
    caseRevision: 1,
    waitingOn: ['warehouseOperator'],
    updatedAt: '2026-11-02T00:00:00Z',
    caseData: {
      cargoItems: [{ cargoItemId: 'ITEM-1' }, { cargoItemId: 'ITEM-2' }],
      legs: [{ legId: 'LEG-1' }],
    },
    outcomes: [],
    tasks: [],
    revisions: [
      {
        index: 0,
        label: 'Customer uploads updated safety sheet',
        situation: 'Current safety sheet omits hazard class.',
        outcome: ['Creates revision r2', 'Re-runs document rules'],
        changes: ['documents'],
        applied: false,
      },
    ],
    incidents: [
      {
        index: 0,
        label: 'Primary carrier Polar cancels',
        situation: 'Polar cancelled LEG-1 overnight.',
        outcome: ['Starts transport planning investigation', 'Proposes replacement offer'],
      },
    ],
    investigations: [],
    ...overrides,
  }
}

function createMockExecutor(): ActionExecutor {
  return {
    pending: false,
    clearFeedback: () => undefined,
    run: async (work) => {
      try {
        return { ok: true, data: await work() }
      } catch (failure: unknown) {
        const message = failure instanceof Error ? failure.message : String(failure)
        const reason = failure instanceof AgentApiError ? failure.reason : undefined
        return { ok: false, message, reason }
      }
    },
  }
}

function createMockClient(overrides: Partial<AgentClient> = {}): AgentClient {
  return {
    cases: vi.fn(),
    caseDetail: vi.fn(),
    rules: vi.fn(),
    tasks: vi.fn(),
    decide: vi.fn(),
    complete: vi.fn(),
    revise: vi.fn(),
    reportIncident: vi.fn(),
    decideProposal: vi.fn(),
    domain: vi.fn(),
    entryForm: vi.fn(),
    submitEntry: vi.fn(),
    timeline: vi.fn(),
    agents: vi.fn(),
    policy: vi.fn(),
    agentCard: vi.fn(),
    controlService: vi.fn(),
    reset: vi.fn(),
    resetCase: vi.fn(),
    ...overrides,
  }
}

describe('CaseActions', () => {
  it('renders order summary, caseFacts, revision, waiting roles, and completion states', () => {
    const readyHtml = renderToStaticMarkup(
      createElement(CaseActions, {
        detail: makeDetail({ status: 'READY', waitingOn: [] }),
        actor: { id: 'wen', role: 'warehouseOperator' },
        domain: testDomain,
        executor: createMockExecutor(),
      }),
    )

    expect(readyHtml).toContain('LOG-004')
    expect(readyHtml).toContain('Releasable')
    expect(readyHtml).toContain('Revision r1')
    expect(readyHtml).toContain('Cold-chain order with one leg.')
    expect(readyHtml).toContain('2 items')
    expect(readyHtml).toContain('1')
    expect(readyHtml).toContain('Confirm release')

    const completedHtml = renderToStaticMarkup(
      createElement(CaseActions, {
        detail: makeDetail({ status: 'COMPLETED', waitingOn: [] }),
        actor: { id: 'dee', role: 'dispatcher' },
        domain: testDomain,
        executor: createMockExecutor(),
      }),
    )

    expect(completedHtml).toContain('Dispatched')
    expect(completedHtml).toContain('Done')
    expect(completedHtml).not.toContain('Confirm release')
    expect(completedHtml).not.toContain('Change the order')
    expect(completedHtml).not.toContain('Report an incident')

    const prefixedDoneHtml = renderToStaticMarkup(
      createElement(CaseActions, {
        detail: makeDetail({ status: 'COMPLETED', waitingOn: [] }),
        actor: { id: 'dee', role: 'dispatcher' },
        domain: {
          ...testDomain,
          completion: {
            role: 'dispatcher',
            label: 'Confirm release',
            nextStep: 'confirms release',
            doneLabel: '✓ Dispatched',
          },
        },
        executor: createMockExecutor(),
      }),
    )
    expect(prefixedDoneHtml.match(/✓/g) ?? []).toHaveLength(1)
    expect(prefixedDoneHtml).toContain('✓ Dispatched')
    expect(prefixedDoneHtml).not.toContain('path d="M20 6 9 17l-5-5"')
  })

  it('calls client.complete through executor and preserves server refusals verbatim', async () => {
    const complete = vi.fn().mockResolvedValue({ caseId: 'LOG-004' })
    const client = createMockClient({ complete })
    const executor = createMockExecutor()
    const runSpy = vi.spyOn(executor, 'run')
    const actor: Actor = { id: 'dee', role: 'dispatcher' }

    const result = await submitCompletion('LOG-004', {
      actor,
      domain: testDomain,
      executor,
      client,
    })

    expect(result.ok).toBe(true)
    expect(runSpy).toHaveBeenCalledWith(expect.any(Function), 'Release confirmed')
    expect(complete).toHaveBeenCalledWith('LOG-004', actor)

    const refusalClient = createMockClient({
      complete: vi
        .fn()
        .mockRejectedValue(
          new AgentApiError('Only the dispatcher can confirm release.', 403, 'ROLE_NOT_ALLOWED'),
        ),
    })
    const refusal = await submitCompletion('LOG-004', {
      actor: { id: 'wen', role: 'warehouseOperator' },
      domain: testDomain,
      executor,
      client: refusalClient,
    })

    expect(refusal).toEqual({
      ok: false,
      message: 'Only the dispatcher can confirm release.',
      reason: 'ROLE_NOT_ALLOWED',
    })
  })

  it('renders investigation proposal fields, escalation, decidedBy, and decision controls', async () => {
    const proposed: Investigation = {
      investigationId: 'inv-1',
      caseId: 'LOG-004',
      caseRevision: 1,
      conversationId: 1,
      startedAt: '2026-11-02T20:00:00Z',
      incident: { type: 'carrierCancelled', legId: 'LEG-1' },
      status: 'PROPOSED',
      proposal: {
        offerId: 'OFF-FROST-0630',
        carrierId: 'CAR-FROST',
        plannedDeparture: '2026-11-03T06:30:00Z',
        extraCostCents: 80000,
        checks: [{ ruleId: 'R29', title: 'Carrier qualification', scope: 'LEG-1', status: 'PASS' }],
        rationale: 'Meets cold-chain and controlled criteria.',
      },
    }

    const proposedHtml = renderToStaticMarkup(
      createElement(CaseActions, {
        detail: makeDetail({ investigations: [proposed] }),
        actor: { id: 'wen', role: 'warehouseOperator' },
        domain: testDomain,
        executor: createMockExecutor(),
      }),
    )

    expect(proposedHtml).toContain('Transport planning agent')
    expect(proposedHtml).toContain('Awaiting the planner')
    expect(proposedHtml).toContain('Carrier of LEG-1 cancelled; planner decides.')
    expect(proposedHtml).toContain('OFF-FROST-0630')
    expect(proposedHtml).toContain('CAR-FROST')
    expect(proposedHtml).toContain('11-03 06:30 UTC')
    expect(proposedHtml).toContain('$800')
    expect(proposedHtml).toContain('R29')
    expect(proposedHtml).toContain('Meets cold-chain and controlled criteria.')
    expect(proposedHtml).toContain('Confirm reroute')
    expect(proposedHtml).toContain('Reject')

    const escalatedHtml = renderToStaticMarkup(
      createElement(CaseActions, {
        detail: makeDetail({
          investigations: [
            {
              ...proposed,
              status: 'ESCALATED',
              proposal: undefined,
              escalation: 'No qualified replacement carrier available.',
            },
          ],
        }),
        actor: { id: 'pat', role: 'transportPlanner' },
        domain: testDomain,
        executor: createMockExecutor(),
      }),
    )

    expect(escalatedHtml).toContain('Handed to a person')
    expect(escalatedHtml).toContain('No qualified replacement carrier available.')

    const confirmedHtml = renderToStaticMarkup(
      createElement(CaseActions, {
        detail: makeDetail({
          investigations: [
            {
              ...proposed,
              status: 'CONFIRMED',
              decidedBy: { id: 'pat', role: 'transportPlanner', at: '2026-11-02T20:10:00Z' },
            },
          ],
        }),
        actor: { id: 'pat', role: 'transportPlanner' },
        domain: testDomain,
        executor: createMockExecutor(),
      }),
    )

    expect(confirmedHtml).toContain('Reroute confirmed')
    expect(confirmedHtml).toContain('Decided by')
    expect(confirmedHtml).toContain('Transport planner')

    const decideProposal = vi.fn().mockResolvedValue({ caseId: 'LOG-004' })
    const client = createMockClient({ decideProposal })
    const executor = createMockExecutor()
    const runSpy = vi.spyOn(executor, 'run')

    await submitProposalDecision('inv-1', 'confirm', {
      actor: { id: 'pat', role: 'transportPlanner' },
      domain: testDomain,
      executor,
      client,
    })

    expect(runSpy).toHaveBeenCalledWith(expect.any(Function), 'Reroute confirmed')
    expect(decideProposal).toHaveBeenCalledWith('inv-1', 'confirm', {
      id: 'pat',
      role: 'transportPlanner',
    })

    await submitProposalDecision('inv-1', 'reject', {
      actor: { id: 'pat', role: 'transportPlanner' },
      domain: testDomain,
      executor,
      client,
    })

    expect(runSpy).toHaveBeenCalledWith(expect.any(Function), 'Reroute rejected')
    expect(decideProposal).toHaveBeenCalledWith('inv-1', 'reject', {
      id: 'pat',
      role: 'transportPlanner',
    })
  })

  it('renders revision and incident confirmation dialogs and submits via executor', async () => {
    const detail = makeDetail()
    const eventsHtml = renderToStaticMarkup(
      createElement(CaseActions, {
        detail,
        actor: { id: 'wen', role: 'warehouseOperator' },
        domain: testDomain,
        executor: createMockExecutor(),
      }),
    )

    expect(eventsHtml).toContain('Change the order')
    expect(eventsHtml).toContain('Report an incident')

    const revision = detail.revisions[0]
    if (!revision) throw new Error('missing revision fixture')
    const revisionDialogHtml = renderToStaticMarkup(
      createElement(
        EventSceneDialog,
        {
          title: 'Change the order',
          triggerLabel: 'Change the order',
          triggerVariant: 'outline',
          confirmLabel: 'Apply change',
          scene: revision,
          disabled: false,
          defaultOpen: true,
          onConfirm: () => undefined,
        },
        createElement('p', null, `Data that changes: ${testDomain.changeLabels.documents}`),
      ),
    )

    expect(revisionDialogHtml).toContain('Customer uploads updated safety sheet')
    expect(revisionDialogHtml).toContain('Current safety sheet omits hazard class.')
    expect(revisionDialogHtml).toContain('Creates revision r2')
    expect(revisionDialogHtml).toContain('Data that changes: documents')
    expect(revisionDialogHtml).toContain('Apply change')

    const incident = detail.incidents[0]
    if (!incident) throw new Error('missing incident fixture')
    const incidentDialogHtml = renderToStaticMarkup(
      createElement(EventSceneDialog, {
        title: 'Report an incident',
        triggerLabel: 'Report an incident',
        triggerVariant: 'accent',
        confirmLabel: 'Report incident',
        scene: incident,
        disabled: false,
        defaultOpen: true,
        onConfirm: () => undefined,
      }),
    )

    expect(incidentDialogHtml).toContain('Primary carrier Polar cancels')
    expect(incidentDialogHtml).toContain('Polar cancelled LEG-1 overnight.')
    expect(incidentDialogHtml).toContain('Starts transport planning investigation')
    expect(incidentDialogHtml).toContain('Report incident')

    const revise = vi.fn().mockResolvedValue({ caseId: 'LOG-004' })
    const reportIncident = vi.fn().mockResolvedValue({ investigationId: 'inv-1' })
    const client = createMockClient({ revise, reportIncident })
    const executor = createMockExecutor()

    await submitRevision('LOG-004', 0, { executor, client })
    expect(revise).toHaveBeenCalledWith('LOG-004', 0)

    await submitIncident('LOG-004', 0, { domain: testDomain, executor, client })
    expect(reportIncident).toHaveBeenCalledWith('LOG-004', 0)
  })

  it('contains no reset or fault-injection controls anywhere in logistics UI source', () => {
    const forbidden = [
      /\bresetCase\b/,
      /\bcontrolService\b/,
      /\.reset\s*\(/,
      /\/demo\/reset/,
      /\/demo\/services/,
      /\/reset\b/,
    ]
    const matches: string[] = []

    for (const [path, source] of Object.entries(uiSourceFiles)) {
      for (const pattern of forbidden) {
        if (pattern.test(source)) {
          matches.push(`${path}: matched ${pattern.source}`)
        }
      }
    }

    expect(matches).toEqual([])
  })
})
