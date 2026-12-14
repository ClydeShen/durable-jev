import type {
  CaseDetail,
  DomainView,
  HumanTask,
  RuleInfo,
  RuleOutcome,
} from '@durable-jev/agent-api'
import { createAgentClient } from '@durable-jev/agent-client'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { ActionExecutor } from '../contracts'
import { DefaultTaskForm } from './default'
import { TaskForm as R22TaskForm } from './r22'
import { buildRoleDecisionContext } from './shared/decision-context'
import { TaskClientProvider } from './shared/task-client'

const domain: DomainView = {
  domainId: 'logistics',
  coordinatorId: 'order-coordination',
  agentIds: ['order-coordination', 'cargo-assurance', 'commercial-control'],
  caseName: { singular: 'order', plural: 'orders' },
  fieldLabels: { customerId: 'Customer' },
  summaryFields: ['customerId'],
  statusLabels: {
    AWAITING_HUMAN: 'Action required',
    READY: 'Ready to dispatch',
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
    retestDeciCelsius: 'Retest temperature (0.1 °C)',
    photoRef: 'Photo reference',
    recipientName: "Recipient's name",
    deliveryNoteRef: 'Delivery note number',
  },
  entryForm: {
    sections: [],
    summary: [],
    options: {
      customers: [
        {
          customerId: 'CUS-BRISK',
          name: 'Brisk Retail Group',
          restrictions: '',
        },
        {
          customerId: 'CUS-MEDI',
          name: 'Southgate Clinics',
          restrictions: 'Deliveries to clinic stores must use the rear loading dock.',
        },
      ],
      carriers: [
        { carrierId: 'CAR-POLAR', name: 'Polar Reefer Lines' },
        { carrierId: 'CAR-HARBOUR', name: 'Harbour Line Freight' },
      ],
      vehicles: [
        { vehicleId: 'VEH-12', carrierId: 'CAR-POLAR', temperatureControlled: true },
        { vehicleId: 'VEH-7', carrierId: 'CAR-HARBOUR', temperatureControlled: false },
      ],
    },
  },
}

const executor: ActionExecutor = {
  pending: false,
  clearFeedback: () => undefined,
  run: async <T>(work: () => Promise<T>) => ({ ok: true, data: await work() }),
}

function makeOutcome(
  ruleId: string,
  status: RuleOutcome['status'],
  observedValue?: unknown,
  scope: RuleOutcome['scope'] = { kind: 'order' },
): RuleOutcome {
  return {
    ruleId,
    scope,
    status,
    observedValue,
    blockedBy: [],
    inputFingerprint: 'fp-1',
  }
}

function makeRule(
  ruleId: string,
  title: string,
  parameters: Record<string, number> = {},
): RuleInfo {
  return {
    ruleId,
    title,
    owner: 'cargo-assurance',
    scope: 'order',
    dependsOn: [],
    kind: 'expression',
    extension: false,
    definition: { unknownPolicy: 'block', invalidationTriggers: [] },
    parameters,
  }
}

function makeTask(overrides: Partial<HumanTask>): HumanTask {
  return {
    humanTaskId: 'ht-1',
    caseId: 'LOG-003',
    ruleId: 'R13',
    scope: { kind: 'cargoItem', cargoItemId: 'ITEM-1' },
    taskType: 'APPROVAL',
    requiredRole: 'complianceReviewer',
    prerequisites: [],
    evidenceRequirements: [],
    target: { caseRevision: 2, entityVersions: {}, inputFingerprint: 'fp-1' },
    status: 'OPEN',
    createdAt: '2026-11-01T00:00:00Z',
    expiresAt: '2026-11-02T12:30:00Z',
    ...overrides,
  }
}

function makeDetail(overrides: Partial<CaseDetail>): CaseDetail {
  return {
    caseId: 'LOG-003',
    story: 'Sample story',
    status: 'AWAITING_HUMAN',
    caseRevision: 1,
    waitingOn: ['complianceReviewer'],
    updatedAt: '2026-11-01T00:00:00Z',
    caseData: {},
    outcomes: [],
    tasks: [],
    revisions: [],
    incidents: [],
    investigations: [],
    ...overrides,
  }
}

describe('role-scoped decision context', () => {
  const client = createAgentClient()
  const rules: RuleInfo[] = [
    makeRule('R10', 'Documents match the goods'),
    makeRule('R12', 'Mixing allowed'),
    makeRule('R19', 'Excursion within tolerance', { excursionToleranceMinutes: 30 }),
    makeRule('R32', 'Within credit'),
    makeRule('R33', 'Exception within limit', { creditExceptionLimitCents: 2000000 }),
    makeRule('R35', 'Extra cost approved', { extraCostApprovalThresholdCents: 50000 }),
    makeRule('DEST-SG-CHEM-3', 'SG hazardous chemical declaration'),
  ]

  it('surfaces controlled cargo, documents, and compliance checks for Compliance reviewer', () => {
    const detail = makeDetail({
      caseId: 'LOG-003',
      caseData: {
        customerId: 'CUS-ACME',
        destinationCountry: 'SG',
        handover: 'dock',
        cargoItems: [
          {
            cargoItemId: 'ITEM-1',
            description: 'Industrial descaling concentrate, 12 drums',
            declaredCategories: ['controlled'],
            controlledClass: 'C2',
            quantity: 12,
            weightGrams: 360000,
            dimensionsMillimetres: { length: 400, width: 400, height: 600 },
          },
        ],
        legs: [
          {
            legId: 'LEG-1',
            sequence: 1,
            origin: 'Northport Warehouse A',
            destination: 'Central Retail DC',
            carrierId: 'CAR-POLAR',
            vehicleId: 'VEH-12',
          },
        ],
        documents: [
          {
            documentId: 'DOC-003-SDS',
            kind: 'safetyDataSheet',
            cargoItemId: 'ITEM-1',
            version: 2,
            source: 'customer upload',
            text: 'Safety data sheet: citric acid descaling concentrate, UN 3265, hazard class 8.',
          },
        ],
      },
      outcomes: [
        makeOutcome('R10', 'PASS', undefined, { kind: 'cargoItem', cargoItemId: 'ITEM-1' }),
        makeOutcome('R12', 'PASS'),
        makeOutcome('R42', 'PASS', 'chemical', { kind: 'cargoItem', cargoItemId: 'ITEM-1' }),
        makeOutcome('DEST-SG-CHEM-3', 'PASS'),
      ],
    })

    const html = renderToStaticMarkup(
      createElement(
        TaskClientProvider,
        { client },
        createElement(DefaultTaskForm, {
          task: makeTask({ ruleId: 'R13', requiredRole: 'complianceReviewer' }),
          rule: makeRule('R13', 'Compliance sign-off'),
          rules,
          detail,
          domain,
          executor,
        }),
      ),
    )

    expect(html).toContain('Compliance &amp; regulatory basis')
    expect(html).toContain('SG')
    expect(html).toContain('C2')
    expect(html).toContain('chemical')
    expect(html).toContain('UN 3265, hazard class 8')
    expect(html).toContain('Polar Reefer Lines (CAR-POLAR)')
    expect(html).toContain('DEST-SG-CHEM-3')
  })

  it('surfaces customer standing, quote breakdown, and credit headroom for Commercial manager', () => {
    const detail = makeDetail({
      caseId: 'LOG-005',
      caseData: {
        customerId: 'CUS-BRISK',
        destinationCountry: 'JP',
        handover: 'dock',
        quote: { amountCents: 900000, extraCostCents: 1300000, currency: 'NZD' },
      },
      outcomes: [
        makeOutcome('R31', 'PASS'),
        makeOutcome('R32', 'FAIL', -1200000),
        makeOutcome('R33', 'PASS', 1200000),
        makeOutcome('R35', 'WAITING_HUMAN'),
      ],
    })

    const html = renderToStaticMarkup(
      createElement(
        TaskClientProvider,
        { client },
        createElement(DefaultTaskForm, {
          task: makeTask({
            caseId: 'LOG-005',
            ruleId: 'R34',
            scope: { kind: 'order' },
            requiredRole: 'commercialManager',
          }),
          rule: makeRule('R34', 'Credit exception approved'),
          rules,
          detail,
          domain,
          executor,
        }),
      ),
    )

    expect(html).toContain('Commercial &amp; credit basis')
    expect(html).toContain('Brisk Retail Group (CUS-BRISK)')
    expect(html).toContain('$9,000')
    expect(html).toContain('$13,000')
    expect(html).toContain('$22,000')
    expect(html).toContain('Over by $12,000')
    expect(html).toContain('R32')
    expect(html).toContain('R33')
  })

  it('surfaces cold-chain target band, sensor calibration, excursions, and warehouse specs', () => {
    const detail = makeDetail({
      caseId: 'LOG-006',
      caseData: {
        customerId: 'CUS-MEDI',
        destinationCountry: 'AU',
        handover: 'dock',
        deliveryWindow: { from: '2026-11-03T09:00:00Z', to: '2026-11-03T15:00:00Z' },
        cargoItems: [
          {
            cargoItemId: 'ITEM-1',
            description: 'Blood sample kits, 2-8C',
            declaredCategories: ['coldChain'],
            quantity: 6,
            weightGrams: 30000,
            dimensionsMillimetres: { length: 500, width: 400, height: 350 },
            temperatureRange: { minDeciCelsius: 20, maxDeciCelsius: 80 },
          },
        ],
        warehouseRecords: [
          {
            cargoItemId: 'ITEM-1',
            inspectionNote: 'Shipper lid dented, seal tape torn on one side.',
            sensor: {
              sensorId: 'SNS-ITEM-1',
              calibrated: true,
              lastRecordAt: '2026-11-02T22:00:00Z',
            },
            temperatureReadings: [
              { at: '2026-11-02T18:30:00Z', deciCelsius: 45 },
              { at: '2026-11-02T20:30:00Z', deciCelsius: 96 },
            ],
          },
        ],
      },
      outcomes: [
        makeOutcome('R18', 'FAIL', 'damaged_packaging', {
          kind: 'cargoItem',
          cargoItemId: 'ITEM-1',
        }),
        makeOutcome('R19', 'FAIL', 120, { kind: 'cargoItem', cargoItemId: 'ITEM-1' }),
        makeOutcome('R20', 'WAITING_HUMAN', undefined, {
          kind: 'cargoItem',
          cargoItemId: 'ITEM-1',
        }),
        makeOutcome('CUST-MEDI-5', 'WAITING_HUMAN'),
      ],
    })

    const qualityHtml = renderToStaticMarkup(
      createElement(
        TaskClientProvider,
        { client },
        createElement(DefaultTaskForm, {
          task: makeTask({
            caseId: 'LOG-006',
            ruleId: 'R20',
            requiredRole: 'qualityReviewer',
          }),
          rule: makeRule('R20', 'Quality disposition'),
          rules,
          detail,
          domain,
          executor,
        }),
      ),
    )

    expect(qualityHtml).toContain('Cold-chain &amp; quality basis')
    expect(qualityHtml).toContain('2.0–8.0 °C')
    expect(qualityHtml).toContain('SNS-ITEM-1 · Calibrated')
    expect(qualityHtml).toContain('4.5–9.6 °C (2)')
    expect(qualityHtml).toContain('120 min (limit 30 min)')
    expect(qualityHtml).toContain('Damaged packaging')
    expect(qualityHtml).toContain('Shipper lid dented, seal tape torn on one side.')

    const warehouseItemHtml = renderToStaticMarkup(
      createElement(
        TaskClientProvider,
        { client },
        createElement(R22TaskForm, {
          task: makeTask({
            caseId: 'LOG-006',
            ruleId: 'R22',
            taskType: 'OPERATION',
            requiredRole: 'warehouseOperator',
            evidenceRequirements: ['retestDeciCelsius', 'photoRef'],
          }),
          rule: makeRule('R22', 'Retest passed'),
          rules,
          detail,
          domain,
          executor,
        }),
      ),
    )

    expect(warehouseItemHtml).toContain('Warehouse &amp; handling basis')
    expect(warehouseItemHtml).toContain('500 × 400 × 350 mm')
    expect(warehouseItemHtml).toContain('30 kg')

    const warehouseOrderHtml = renderToStaticMarkup(
      createElement(
        TaskClientProvider,
        { client },
        createElement(DefaultTaskForm, {
          task: makeTask({
            caseId: 'LOG-006',
            ruleId: 'CUST-MEDI-5',
            scope: { kind: 'order' },
            taskType: 'OPERATION',
            requiredRole: 'warehouseOperator',
            evidenceRequirements: ['recipientName', 'deliveryNoteRef'],
          }),
          rule: makeRule('CUST-MEDI-5', 'Named recipient on delivery note'),
          rules,
          detail,
          domain,
          executor,
        }),
      ),
    )

    expect(warehouseOrderHtml).toContain('Southgate Clinics (CUS-MEDI)')
    expect(warehouseOrderHtml).toContain('rear loading dock')
  })

  it('builds route context for Transport planner and readiness summary for Dispatcher', () => {
    const detail = makeDetail({
      caseId: 'LOG-007',
      status: 'ON_HOLD',
      waitingOn: ['transportPlanner'],
      caseData: {
        customerId: 'CUS-MEDI',
        destinationCountry: 'DE',
        handover: 'dock',
        deliveryWindow: { from: '2026-11-06T09:00:00Z', to: '2026-11-06T15:00:00Z' },
        quote: { amountCents: 280000, extraCostCents: 0, currency: 'NZD' },
        cargoItems: [
          { cargoItemId: 'ITEM-1', declaredCategories: ['coldChain'], weightGrams: 50000 },
        ],
        legs: [
          {
            legId: 'LEG-1',
            sequence: 1,
            origin: 'Northport Warehouse A',
            destination: 'Riverside Cross-dock',
            carrierId: 'CAR-POLAR',
            vehicleId: 'VEH-12',
            plannedDeparture: '2026-11-06T05:00:00Z',
            plannedArrival: '2026-11-06T08:00:00Z',
          },
        ],
      },
      outcomes: [
        makeOutcome('R26', 'FAIL', 'HUB-RIV', { kind: 'leg', legId: 'LEG-1' }),
        makeOutcome('R30', 'FAIL'),
        makeOutcome('R40', 'FAIL'),
      ],
    })

    const transportCtx = buildRoleDecisionContext({
      role: 'transportPlanner',
      detail,
      domain,
      rules,
    })
    expect(transportCtx.title).toBe('Route & capacity basis')
    expect(transportCtx.records[0]?.title).toBe('Leg 1 · LEG-1')
    expect(transportCtx.records[0]?.badge).toBe('Polar Reefer Lines (CAR-POLAR)')
    expect(transportCtx.checks.map((entry) => entry.ruleId)).toEqual(['R26', 'R30'])

    const dispatcherCtx = buildRoleDecisionContext({
      role: 'dispatcher',
      detail,
      domain,
      rules,
    })
    expect(dispatcherCtx.title).toBe('Release readiness')
    expect(dispatcherCtx.metrics.find((m) => m.label === 'Rule checks')?.value).toBe(
      '0 pass · 3 fail · 0 wait',
    )
    expect(dispatcherCtx.metrics.find((m) => m.label === 'Order value')?.value).toBe('$2,800')
  })
})
