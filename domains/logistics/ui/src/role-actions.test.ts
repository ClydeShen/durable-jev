import type { CaseDetail, DomainView, Investigation } from '@durable-jev/agent-api'
import { AgentApiError } from '@durable-jev/agent-client'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { submitCompletion, submitProposalDecision } from './case-actions/action-helpers'
import type { ActionExecutor, AgentClient } from './contracts'
import { Workspace as DispatcherWorkspace } from './roles/dispatcher/workspace'
import { ProposalPanel } from './roles/transport-planner/proposal-panel'
import { Workspace as TransportPlannerWorkspace } from './roles/transport-planner/workspace'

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
  changeLabels: {},
  refusalTexts: {},
  eventTexts: {
    'case.completed': { short: 'Released', toast: 'Release confirmed' },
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
      legs: [{ legId: 'LEG-1', sequence: 1, origin: 'Northport', destination: 'Southgate' }],
    },
    outcomes: [],
    tasks: [],
    revisions: [],
    incidents: [],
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

describe('left-column dispatcher and transport planner actions', () => {
  it('renders dispatcher release action in the left workspace for READY, COMPLETED, and waiting states', () => {
    const readyHtml = renderToStaticMarkup(
      createElement(DispatcherWorkspace, {
        role: 'dispatcher',
        roleLabel: 'Dispatcher',
        actor: { id: 'dee', role: 'dispatcher' },
        tasks: [],
        cases: [],
        selectedCaseId: 'LOG-004',
        detail: makeDetail({ status: 'READY', waitingOn: [] }),
        rules: [],
        domain: testDomain,
        executor: createMockExecutor(),
        renderTaskForm: () => null,
      }),
    )

    expect(readyHtml).toContain('data-role="dispatcher"')
    expect(readyHtml).toContain('Order release')
    expect(readyHtml).toContain('Confirm release')
    expect(readyHtml).toContain('Release readiness')

    const waitingHtml = renderToStaticMarkup(
      createElement(DispatcherWorkspace, {
        role: 'dispatcher',
        roleLabel: 'Dispatcher',
        actor: { id: 'dee', role: 'dispatcher' },
        tasks: [],
        cases: [],
        selectedCaseId: 'LOG-004',
        detail: makeDetail({ status: 'AWAITING_HUMAN', waitingOn: ['warehouseOperator'] }),
        rules: [],
        domain: testDomain,
        executor: createMockExecutor(),
        renderTaskForm: () => null,
      }),
    )

    expect(waitingHtml).toContain('Release blocked until R40 passes')
    expect(waitingHtml).toContain('Warehouse operator')
    expect(waitingHtml).not.toContain('Confirm release')

    const completedHtml = renderToStaticMarkup(
      createElement(DispatcherWorkspace, {
        role: 'dispatcher',
        roleLabel: 'Dispatcher',
        actor: { id: 'dee', role: 'dispatcher' },
        tasks: [],
        cases: [],
        selectedCaseId: 'LOG-004',
        detail: makeDetail({ status: 'COMPLETED', waitingOn: [] }),
        rules: [],
        domain: testDomain,
        executor: createMockExecutor(),
        renderTaskForm: () => null,
      }),
    )

    expect(completedHtml).toContain('Done')
    expect(completedHtml).not.toContain('Confirm release')

    const prefixedDoneHtml = renderToStaticMarkup(
      createElement(DispatcherWorkspace, {
        role: 'dispatcher',
        roleLabel: 'Dispatcher',
        actor: { id: 'dee', role: 'dispatcher' },
        tasks: [],
        cases: [],
        selectedCaseId: 'LOG-004',
        detail: makeDetail({ status: 'COMPLETED', waitingOn: [] }),
        rules: [],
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
        renderTaskForm: () => null,
      }),
    )
    expect(prefixedDoneHtml.match(/✓/g) ?? []).toHaveLength(1)
    expect(prefixedDoneHtml).toContain('✓ Dispatched')
  })

  it('renders transport planner proposal decisions and route plan in the left workspace', async () => {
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
      createElement(TransportPlannerWorkspace, {
        role: 'transportPlanner',
        roleLabel: 'Transport planner',
        actor: { id: 'pat', role: 'transportPlanner' },
        tasks: [],
        cases: [],
        selectedCaseId: 'LOG-004',
        detail: makeDetail({ investigations: [proposed] }),
        rules: [],
        domain: testDomain,
        executor: createMockExecutor(),
        renderTaskForm: () => null,
      }),
    )

    expect(proposedHtml).toContain('data-role="transport-planner"')
    expect(proposedHtml).toContain('Transport planning agent')
    expect(proposedHtml).toContain('Awaiting the planner')
    expect(proposedHtml).toContain('OFF-FROST-0630')
    expect(proposedHtml).toContain('$800')
    expect(proposedHtml).toContain('Confirm reroute')
    expect(proposedHtml).toContain('Reject')
    expect(proposedHtml).toContain('Transport plan')

    const escalatedHtml = renderToStaticMarkup(
      createElement(ProposalPanel, {
        investigations: [
          {
            ...proposed,
            status: 'ESCALATED',
            proposal: undefined,
            escalation: 'No qualified replacement carrier available.',
          },
        ],
        ctx: {
          actor: { id: 'pat', role: 'transportPlanner' },
          domain: testDomain,
          executor: createMockExecutor(),
          client: createMockClient(),
        },
      }),
    )
    expect(escalatedHtml).toContain('Handed to a person')
    expect(escalatedHtml).toContain('No qualified replacement carrier available.')

    const confirmedHtml = renderToStaticMarkup(
      createElement(ProposalPanel, {
        investigations: [
          {
            ...proposed,
            status: 'CONFIRMED',
            decidedBy: { id: 'pat', role: 'transportPlanner', at: '2026-11-02T20:10:00Z' },
          },
        ],
        ctx: {
          actor: { id: 'pat', role: 'transportPlanner' },
          domain: testDomain,
          executor: createMockExecutor(),
          client: createMockClient(),
        },
      }),
    )
    expect(confirmedHtml).toContain('Reroute confirmed')
    expect(confirmedHtml).toContain('Decided by')

    const complete = vi.fn().mockResolvedValue({ caseId: 'LOG-004' })
    const decideProposal = vi.fn().mockResolvedValue({ caseId: 'LOG-004' })
    const client = createMockClient({ complete, decideProposal })
    const executor = createMockExecutor()

    const completionRes = await submitCompletion('LOG-004', {
      actor: { id: 'dee', role: 'dispatcher' },
      domain: testDomain,
      executor,
      client,
    })
    expect(completionRes.ok).toBe(true)
    expect(complete).toHaveBeenCalledWith('LOG-004', { id: 'dee', role: 'dispatcher' })

    await submitProposalDecision('inv-1', 'confirm', {
      actor: { id: 'pat', role: 'transportPlanner' },
      domain: testDomain,
      executor,
      client,
    })
    expect(decideProposal).toHaveBeenCalledWith('inv-1', 'confirm', {
      id: 'pat',
      role: 'transportPlanner',
    })
  })
})
