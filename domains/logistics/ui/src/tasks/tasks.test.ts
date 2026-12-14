import type {
  Actor,
  CaseSummary,
  DomainView,
  HumanTask,
  RuleInfo,
  TaskDecision,
} from '@durable-jev/agent-api'
import { AgentApiError, createAgentClient } from '@durable-jev/agent-client'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import type { ActionExecutor, ActionResult, AgentClient } from '../contracts'
import { Workspace as CommercialManagerWorkspace } from '../roles/commercial-manager/workspace'
import { Workspace as ComplianceReviewerWorkspace } from '../roles/compliance-reviewer/workspace'
import { Workspace as DispatcherWorkspace } from '../roles/dispatcher/workspace'
import { Workspace as QualityReviewerWorkspace } from '../roles/quality-reviewer/workspace'
import { Workspace as TransportPlannerWorkspace } from '../roles/transport-planner/workspace'
import { Workspace as WarehouseOperatorWorkspace } from '../roles/warehouse-operator/workspace'
import { DefaultTaskForm } from './default'
import { TaskForm as R22TaskForm } from './r22'
import { groupTasksByCase, partitionTasks } from './shared/role-workspace-view'
import { formatScope } from './shared/task-card-frame'
import { TaskClientProvider } from './shared/task-client'
import {
  buildApprovalDecision,
  buildOperationDecision,
  formatCelsiusPreview,
  submitTaskDecision,
} from './shared/task-submission'

const sampleDomain: DomainView = {
  domainId: 'logistics',
  coordinatorId: 'order-coordination',
  agentIds: ['order-coordination', 'cargo-assurance', 'commercial-control'],
  caseName: { singular: 'order', plural: 'orders' },
  fieldLabels: { customerId: 'Customer' },
  summaryFields: ['customerId'],
  statusLabels: {
    AWAITING_HUMAN: 'Action required',
    ON_HOLD: 'On hold',
    READY: 'Releasable',
  },
  roleLabels: {
    transportPlanner: 'Transport planner',
    complianceReviewer: 'Compliance reviewer',
    qualityReviewer: 'Quality reviewer',
    commercialManager: 'Commercial manager',
    warehouseOperator: 'Warehouse operator',
    dispatcher: 'Dispatcher',
  },
  caseFacts: [],
  scopes: {
    cargoItem: { rule: 'for each cargo item', name: 'item', idPath: 'cargoItemId' },
    leg: { rule: 'for each leg', name: 'leg', idPath: 'legId' },
  },
  changeLabels: {},
  refusalTexts: {},
  eventTexts: {},
  checkNotes: {},
  operators: {
    byRole: {
      transportPlanner: 'pat',
      complianceReviewer: 'alice',
      qualityReviewer: 'bob',
      commercialManager: 'carol',
      warehouseOperator: 'wen',
      dispatcher: 'dee',
    },
    initialRole: 'warehouseOperator',
  },
  evidenceLabels: {
    loadScanId: 'Load scan ID',
    sealNumber: 'Seal number',
    retestDeciCelsius: 'Retest temperature (0.1 °C)',
    photoRef: 'Photo reference',
    recipientName: "Recipient's name",
    deliveryNoteRef: 'Delivery note number',
  },
}

function makeRule(ruleId: string, title: string, owner: string, scope: string): RuleInfo {
  return {
    ruleId,
    title,
    owner,
    scope,
    dependsOn: [],
    kind: 'humanGate',
    extension: false,
    definition: { unknownPolicy: 'block', invalidationTriggers: [] },
    parameters: {},
  }
}

const sampleRules: RuleInfo[] = [
  makeRule('R13', 'Compliance sign-off', 'cargo-assurance', 'cargoItem'),
  makeRule('R22', 'Retest passed', 'cargo-assurance', 'cargoItem'),
  makeRule('R34', 'Credit exception approved', 'commercial-control', 'order'),
  makeRule('R39', 'Loaded', 'order-coordination', 'order'),
]

function makeCase(caseId: string, status: string, waitingOn: string[]): CaseSummary {
  return {
    caseId,
    story: `${caseId} story`,
    status,
    caseRevision: 1,
    waitingOn,
    updatedAt: '2026-11-01T00:00:00Z',
  }
}

const sampleCases: CaseSummary[] = [
  makeCase('LOG-001', 'AWAITING_HUMAN', ['warehouseOperator']),
  makeCase('LOG-002', 'ON_HOLD', ['warehouseOperator']),
  makeCase('LOG-005', 'AWAITING_HUMAN', ['commercialManager']),
]

function makeTask(overrides: Partial<HumanTask>): HumanTask {
  return {
    humanTaskId: 'ht-default',
    caseId: 'LOG-001',
    ruleId: 'R39',
    scope: { kind: 'order' },
    taskType: 'OPERATION',
    requiredRole: 'warehouseOperator',
    prerequisites: [],
    evidenceRequirements: ['loadScanId', 'sealNumber'],
    target: { caseRevision: 1, entityVersions: {}, inputFingerprint: 'fp-1' },
    status: 'OPEN',
    createdAt: '2026-11-01T00:00:00Z',
    expiresAt: '2026-11-02T12:30:00Z',
    ...overrides,
  }
}

function makeExecutor(): {
  executor: ActionExecutor
  errors: string[]
  successes: string[]
} {
  const errors: string[] = []
  const successes: string[] = []
  const executor: ActionExecutor = {
    pending: false,
    clearFeedback: () => undefined,
    run: async <T>(work: () => Promise<T>, successMessage: string): Promise<ActionResult<T>> => {
      try {
        const data = await work()
        successes.push(successMessage)
        return { ok: true, data }
      } catch (failure: unknown) {
        const message =
          failure instanceof AgentApiError || failure instanceof Error
            ? failure.message
            : String(failure)
        const reason = failure instanceof AgentApiError ? failure.reason : undefined
        errors.push(message)
        return { ok: false, message, reason }
      }
    },
  }
  return { executor, errors, successes }
}

function makeMockClient(decideImpl: AgentClient['decide']): AgentClient {
  return {
    ...createAgentClient(),
    decide: decideImpl,
  }
}

describe('logistics task forms and role workspaces', () => {
  it('renders approval tasks with chain progress, four-eyes guidance, and approve/reject actions', () => {
    const { executor } = makeExecutor()
    const client = makeMockClient(async () => ({ ok: true }))
    const approvalTask = makeTask({
      humanTaskId: 'ht-r34',
      caseId: 'LOG-005',
      ruleId: 'R34',
      taskType: 'APPROVAL',
      requiredRole: 'commercialManager',
      evidenceRequirements: [],
      approvalChain: {
        chainId: 'chain-r34',
        mode: 'sequential',
        distinctActors: true,
        stepIndex: 1,
        stepCount: 2,
      },
    })

    const html = renderToStaticMarkup(
      createElement(
        TaskClientProvider,
        { client },
        createElement(DefaultTaskForm, {
          task: approvalTask,
          rule: sampleRules.find((r) => r.ruleId === 'R34'),
          domain: sampleDomain,
          executor,
          actor: { id: 'dave', role: 'commercialManager' },
        }),
      ),
    )

    expect(html).toContain('R34')
    expect(html).toContain('Credit exception approved')
    expect(html).toContain('Approval')
    expect(html).toContain('Step 2 of 2 (sequential)')
    expect(html).toContain('Four-eyes rule')
    expect(html).toContain('Comment (optional)')
    expect(html).toContain('Approve')
    expect(html).toContain('Reject')
  })

  it('renders generic operation tasks and specialized R22 retest form with evidence labels', () => {
    const { executor } = makeExecutor()
    const client = makeMockClient(async () => ({ ok: true }))
    const r39Task = makeTask({ humanTaskId: 'ht-r39', ruleId: 'R39' })
    const r22Task = makeTask({
      humanTaskId: 'ht-r22',
      caseId: 'LOG-002',
      ruleId: 'R22',
      scope: { kind: 'cargoItem', cargoItemId: 'ITEM-1' },
      evidenceRequirements: ['retestDeciCelsius', 'photoRef'],
    })

    const defaultHtml = renderToStaticMarkup(
      createElement(
        TaskClientProvider,
        { client },
        createElement(DefaultTaskForm, {
          task: r39Task,
          rule: sampleRules.find((r) => r.ruleId === 'R39'),
          domain: sampleDomain,
          executor,
        }),
      ),
    )
    expect(defaultHtml).toContain('Loaded')
    expect(defaultHtml).toContain('Load scan ID')
    expect(defaultHtml).toContain('Seal number')
    expect(defaultHtml).toContain('Complete and submit')

    const r22Html = renderToStaticMarkup(
      createElement(
        TaskClientProvider,
        { client },
        createElement(R22TaskForm, {
          task: r22Task,
          rule: sampleRules.find((r) => r.ruleId === 'R22'),
          domain: sampleDomain,
          executor,
        }),
      ),
    )
    expect(r22Html).toContain('Retest passed')
    expect(r22Html).toContain('item ITEM-1')
    expect(r22Html).toContain('Retest temperature (0.1 °C)')
    expect(r22Html).toContain('type="number"')
    expect(r22Html).toContain('Photo reference')
    expect(r22Html).toContain('Complete and submit')

    expect(formatCelsiusPreview('46')).toBe('4.6 °C')
    expect(formatCelsiusPreview('-15')).toBe('-1.5 °C')
    expect(formatCelsiusPreview('')).toBeUndefined()
    expect(formatCelsiusPreview('invalid')).toBeUndefined()
    expect(formatScope({ kind: 'order' }, sampleDomain)).toBe('order')
    expect(formatScope({ kind: 'cargoItem', cargoItemId: 'ITEM-1' }, sampleDomain)).toBe(
      'item ITEM-1',
    )
    expect(formatScope({ kind: 'leg', legId: 'LEG-2' }, sampleDomain)).toBe('leg LEG-2')
  })

  it('submits approval and operation decisions through client.decide and executor.run', async () => {
    const decideSpy = vi.fn<AgentClient['decide']>(async () => ({ ok: true }))
    const client = makeMockClient(decideSpy)
    const { executor, successes } = makeExecutor()

    const approvalTask = makeTask({
      humanTaskId: 'ht-r13',
      ruleId: 'R13',
      taskType: 'APPROVAL',
      requiredRole: 'complianceReviewer',
      evidenceRequirements: [],
    })
    const alice: Actor = { id: 'alice', role: 'complianceReviewer' }
    const approveDecision: TaskDecision = buildApprovalDecision('approve', '  verified  ')
    const approveResult = await submitTaskDecision({
      client,
      executor,
      task: approvalTask,
      actor: alice,
      decision: approveDecision,
      successMessage: 'R13 approved',
    })
    expect(approveResult).toEqual({ ok: true, data: { ok: true } })
    expect(decideSpy).toHaveBeenCalledWith(
      'ht-r13',
      { type: 'approve', comment: 'verified' },
      alice,
    )

    const rejectDecision = buildApprovalDecision('reject', '   ')
    await submitTaskDecision({
      client,
      executor,
      task: approvalTask,
      actor: alice,
      decision: rejectDecision,
      successMessage: 'R13 rejected',
    })
    expect(decideSpy).toHaveBeenCalledWith('ht-r13', { type: 'reject' }, alice)

    const r22Task = makeTask({
      humanTaskId: 'ht-r22',
      ruleId: 'R22',
      evidenceRequirements: ['retestDeciCelsius', 'photoRef'],
    })
    const wen: Actor = { id: 'wen', role: 'warehouseOperator' }
    const opDecision = buildOperationDecision({
      retestDeciCelsius: ' 46 ',
      photoRef: ' photo-retest-1 ',
    })
    await submitTaskDecision({
      client,
      executor,
      task: r22Task,
      actor: wen,
      decision: opDecision,
      successMessage: 'R22 completed',
    })
    expect(decideSpy).toHaveBeenCalledWith(
      'ht-r22',
      {
        type: 'complete',
        fields: { retestDeciCelsius: '46', photoRef: 'photo-retest-1' },
        evidenceRefs: ['46', 'photo-retest-1'],
      },
      wen,
    )
    expect(successes).toEqual(['R13 approved', 'R13 rejected', 'R22 completed'])
  })

  it('partitions tasks across current and other orders and renders all six role workspaces', () => {
    const { executor } = makeExecutor()
    const client = makeMockClient(async () => ({ ok: true }))
    const tasks = [
      makeTask({ humanTaskId: 'ht-1', caseId: 'LOG-001', ruleId: 'R39' }),
      makeTask({
        humanTaskId: 'ht-2',
        caseId: 'LOG-002',
        ruleId: 'R22',
        evidenceRequirements: ['retestDeciCelsius', 'photoRef'],
      }),
    ]

    const { currentTasks, otherTasks } = partitionTasks(tasks, 'LOG-001')
    expect(currentTasks.map((entry) => entry.humanTaskId)).toEqual(['ht-1'])
    expect(otherTasks.map((entry) => entry.humanTaskId)).toEqual(['ht-2'])
    expect(groupTasksByCase(otherTasks).map(([id]) => id)).toEqual(['LOG-002'])

    const html = renderToStaticMarkup(
      createElement(
        TaskClientProvider,
        { client },
        createElement(WarehouseOperatorWorkspace, {
          role: 'warehouseOperator',
          roleLabel: 'Warehouse operator',
          actor: { id: 'wen', role: 'warehouseOperator' },
          tasks,
          cases: sampleCases,
          selectedCaseId: 'LOG-001',
          rules: sampleRules,
          domain: sampleDomain,
          executor,
          onSelectCase: () => undefined,
          renderTaskForm: (props) =>
            props.task.ruleId === 'R22'
              ? createElement(R22TaskForm, { key: props.task.humanTaskId, ...props })
              : createElement(DefaultTaskForm, { key: props.task.humanTaskId, ...props }),
        }),
      ),
    )

    expect(html).toContain('Current order · LOG-001')
    expect(html).toContain('Other orders')
    expect(html).toContain('LOG-002')
    expect(html).toContain('On hold')
    expect(html).toContain('Open order')
    expect(html).toContain('Loaded')
    expect(html).toContain('Retest passed')

    const roles = [
      ['transportPlanner', 'Transport planner', TransportPlannerWorkspace],
      ['complianceReviewer', 'Compliance reviewer', ComplianceReviewerWorkspace],
      ['qualityReviewer', 'Quality reviewer', QualityReviewerWorkspace],
      ['commercialManager', 'Commercial manager', CommercialManagerWorkspace],
      ['dispatcher', 'Dispatcher', DispatcherWorkspace],
    ] as const
    for (const [role, roleLabel, WorkspaceComponent] of roles) {
      const roleHtml = renderToStaticMarkup(
        createElement(WorkspaceComponent, {
          role,
          roleLabel,
          actor: { id: sampleDomain.operators.byRole[role] ?? role, role },
          tasks: [],
          cases: sampleCases,
          selectedCaseId: 'LOG-001',
          rules: sampleRules,
          domain: sampleDomain,
          executor,
          onSelectCase: () => undefined,
          renderTaskForm: (props) => createElement(DefaultTaskForm, props),
        }),
      )
      expect(roleHtml).toContain(roleLabel)
    }
  })

  it('surfaces unauthorized, missing-evidence, and duplicate/not-open refusals verbatim without clearing draft inputs', async () => {
    const fetchRefusal =
      (reason: string, message: string): typeof fetch =>
      async () =>
        new Response(JSON.stringify({ ok: false, reason, message }), {
          status: 422,
          headers: { 'content-type': 'application/json' },
        })

    const originalFetch = globalThis.fetch
    try {
      const r39Task = makeTask({ humanTaskId: 'ht-r39', ruleId: 'R39' })
      const emptyDraft = { loadScanId: '', sealNumber: '' }
      const missingClient = createAgentClient({ getRefusalTexts: () => sampleDomain.refusalTexts })
      globalThis.fetch = fetchRefusal(
        'MISSING_EVIDENCE',
        'missing evidence: loadScanId, sealNumber',
      )
      const { executor: missingExec, errors: missingErrors } = makeExecutor()

      const missingResult = await submitTaskDecision({
        client: missingClient,
        executor: missingExec,
        task: r39Task,
        actor: { id: 'wen', role: 'warehouseOperator' },
        decision: buildOperationDecision(emptyDraft),
        successMessage: 'R39 completed',
      })
      expect(missingResult).toEqual({
        ok: false,
        reason: 'MISSING_EVIDENCE',
        message: 'missing evidence: loadScanId, sealNumber',
      })
      expect(missingErrors).toEqual(['missing evidence: loadScanId, sealNumber'])

      const partialDraft = { loadScanId: 'SCAN-1', sealNumber: '' }
      globalThis.fetch = fetchRefusal(
        'UNAUTHORIZED',
        'You need the Warehouse operator role to work on this task.',
      )
      const { executor: unauthExec } = makeExecutor()
      const unauthResult = await submitTaskDecision({
        client: missingClient,
        executor: unauthExec,
        task: r39Task,
        actor: { id: 'dee', role: 'dispatcher' },
        decision: buildOperationDecision(partialDraft),
        successMessage: 'R39 completed',
      })
      expect(unauthResult).toEqual({
        ok: false,
        reason: 'UNAUTHORIZED',
        message: 'You need the Warehouse operator role to work on this task.',
      })
      expect(partialDraft).toEqual({ loadScanId: 'SCAN-1', sealNumber: '' })

      globalThis.fetch = fetchRefusal('NOT_OPEN', 'task is APPROVED')
      const { executor: notOpenExec } = makeExecutor()
      const notOpenResult = await submitTaskDecision({
        client: missingClient,
        executor: notOpenExec,
        task: makeTask({ humanTaskId: 'ht-r13', ruleId: 'R13', taskType: 'APPROVAL' }),
        actor: { id: 'alice', role: 'complianceReviewer' },
        decision: buildApprovalDecision('approve', 'second click'),
        successMessage: 'R13 approved',
      })
      expect(notOpenResult).toEqual({
        ok: false,
        reason: 'NOT_OPEN',
        message: 'task is APPROVED',
      })
    } finally {
      globalThis.fetch = originalFetch
    }
  })
})
