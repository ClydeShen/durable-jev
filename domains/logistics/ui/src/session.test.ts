import type { Actor, CaseDetail, DomainView, HumanTask } from '@durable-jev/agent-api'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { CaseActions } from './case-actions/index'
import { StatusBanner } from './components/ui/status-banner'
import type { ActionExecutor, SessionRole } from './contracts'
import { OrderEntry } from './entry/index'
import { Workspace as CommercialManagerWorkspace } from './roles/commercial-manager/workspace'
import { Workspace as ComplianceReviewerWorkspace } from './roles/compliance-reviewer/workspace'
import { Workspace as DispatcherWorkspace } from './roles/dispatcher/workspace'
import { Workspace as QualityReviewerWorkspace } from './roles/quality-reviewer/workspace'
import { Workspace as TransportPlannerWorkspace } from './roles/transport-planner/workspace'
import { Workspace as WarehouseOperatorWorkspace } from './roles/warehouse-operator/workspace'
import { RoleSignInScreen, Shell } from './shell'
import { DefaultTaskForm } from './tasks/default'

const sampleDomain: DomainView = {
  domainId: 'logistics',
  coordinatorId: 'order-coordination',
  agentIds: ['order-coordination', 'cargo-assurance'],
  caseName: { singular: 'order', plural: 'orders' },
  fieldLabels: { customerId: 'Customer' },
  summaryFields: ['customerId'],
  statusLabels: { AWAITING_HUMAN: 'Action required', READY: 'Ready' },
  roleLabels: {
    transportPlanner: 'Transport planner',
    warehouseOperator: 'Warehouse operator',
  },
  caseFacts: [],
  scopes: {},
  changeLabels: {},
  refusalTexts: {},
  eventTexts: {},
  checkNotes: {},
  operators: {
    byRole: {
      transportPlanner: 'pat',
      warehouseOperator: 'wen',
    },
    initialRole: 'warehouseOperator',
  },
  evidenceLabels: {},
}

const noopExecutor: ActionExecutor = {
  pending: false,
  clearFeedback: () => undefined,
  run: async <T>(work: () => Promise<T>) => ({ ok: true, data: await work() }),
}

describe('logistics UI contract components', () => {
  it('renders declared roles dynamically on the role sign-in screen', () => {
    const roles: SessionRole[] = [
      { role: 'transportPlanner', label: 'Transport planner', operatorId: 'pat' },
      { role: 'warehouseOperator', label: 'Warehouse operator', operatorId: 'wen' },
    ]
    const html = renderToStaticMarkup(
      createElement(RoleSignInScreen, {
        domain: sampleDomain,
        roles,
        onSignIn: () => undefined,
        dark: false,
        onToggleTheme: () => undefined,
      }),
    )
    expect(html).toContain('Logistics Operations')
    expect(html).toContain('data-role="transport-planner"')
    expect(html).toContain('data-role="warehouse-operator"')
    expect(html).toContain('Transport planner')
    expect(html).toContain('pat')
    expect(html).toContain('Warehouse operator')
    expect(html).toContain('wen')
  })

  it('renders the shell loading state and placeholder slots cleanly', () => {
    const shellHtml = renderToStaticMarkup(createElement(Shell))
    expect(shellHtml).toContain('Loading domain configuration')

    const entryHtml = renderToStaticMarkup(
      createElement(OrderEntry, {
        onCreated: () => undefined,
        onCancel: () => undefined,
        executor: noopExecutor,
      }),
    )
    expect(entryHtml).toContain('New order')

    const task: HumanTask = {
      humanTaskId: 'ht-1',
      caseId: 'LOG-001',
      ruleId: 'R39',
      scope: { kind: 'order' },
      taskType: 'OPERATION',
      requiredRole: 'warehouseOperator',
      prerequisites: [],
      evidenceRequirements: ['loadScanId'],
      target: { caseRevision: 1, entityVersions: {}, inputFingerprint: 'fp-1' },
      status: 'OPEN',
      createdAt: '2026-01-01T00:00:00Z',
      expiresAt: '2026-01-02T00:00:00Z',
    }
    const taskHtml = renderToStaticMarkup(
      createElement(DefaultTaskForm, {
        task,
        domain: sampleDomain,
        executor: noopExecutor,
      }),
    )
    expect(taskHtml).toContain('R39')

    const actor: Actor = { id: 'wen', role: 'warehouseOperator' }
    const detail: CaseDetail = {
      caseId: 'LOG-001',
      story: 'Sample order',
      status: 'AWAITING_HUMAN',
      caseRevision: 1,
      waitingOn: ['warehouseOperator'],
      updatedAt: '2026-01-01T00:00:00Z',
      caseData: {},
      outcomes: [],
      tasks: [task],
      revisions: [],
      incidents: [],
      investigations: [],
    }
    const actionsHtml = renderToStaticMarkup(
      createElement(CaseActions, {
        detail,
        actor,
        domain: sampleDomain,
        executor: noopExecutor,
      }),
    )
    expect(actionsHtml).toContain('LOG-001')
    expect(actionsHtml).toContain('Action required')

    const bannerHtml = renderToStaticMarkup(
      createElement(StatusBanner, {
        error: 'You need the Dispatcher role to work on this task.',
        onDismiss: () => undefined,
      }),
    )
    expect(bannerHtml).toContain('You need the Dispatcher role to work on this task.')
  })

  it.each([
    ['transportPlanner', 'Transport planner', TransportPlannerWorkspace],
    ['complianceReviewer', 'Compliance reviewer', ComplianceReviewerWorkspace],
    ['qualityReviewer', 'Quality reviewer', QualityReviewerWorkspace],
    ['commercialManager', 'Commercial manager', CommercialManagerWorkspace],
    ['warehouseOperator', 'Warehouse operator', WarehouseOperatorWorkspace],
    ['dispatcher', 'Dispatcher', DispatcherWorkspace],
  ])('renders role workspace for %s', (role, roleLabel, WorkspaceComponent) => {
    const html = renderToStaticMarkup(
      createElement(WorkspaceComponent, {
        role,
        roleLabel,
        actor: { id: 'user-1', role },
        tasks: [],
        cases: [],
        rules: [],
        domain: sampleDomain,
        executor: noopExecutor,
        renderTaskForm: (props) => createElement(DefaultTaskForm, props),
      }),
    )
    expect(html).toContain(roleLabel)
  })
})
