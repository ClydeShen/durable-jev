import type {
  CaseDetail,
  DomainView,
  HumanTask,
  Role,
  RuleInfo,
  RuleOutcome,
} from '@durable-jev/agent-api'
import { checkStatusLabels, countOf, moneyOf } from '@durable-jev/agent-client'
import type { BadgeVariant } from '../../components/ui/badge'
import {
  asOrderData,
  buildCustomerRestrictionRecord,
  type CargoItemData,
  type ContextMetric,
  type ContextRecord,
  cargoRecordsFor,
  carrierDisplay,
  customerDisplay,
  type DecisionContext,
  documentRecordsFor,
  findOutcome,
  formatDimensions,
  formatRouteSummary,
  formatTempBand,
  formatUtcShort,
  formatWeightKg,
  formatWindow,
  handoverLabel,
  type OrderData,
  outcomeMetric,
  type ReferenceLookup,
  readLookup,
  ruleParamNumber,
  scopedCargoItems,
  scopedDocuments,
  selectChecks,
  statusToneOf,
  summarizeOutcomes,
  summarizeTemperatures,
  type WarehouseRecordData,
} from './decision-context-format'

export type {
  ContextCheck,
  ContextMetric,
  ContextRecord,
  DecisionContext,
} from './decision-context-format'

const riskSignalNames: Record<string, string> = {
  no_risk: 'No risk',
  damaged_packaging: 'Damaged packaging',
  cold_chain_risk: 'Cold-chain risk',
}

const complianceRules = new Set('R03 R04 R09 R10 R11 R12 R13 R14 R41 R42'.split(' '))
const commercialRules = new Set('R27 R31 R32 R33 R34 R35 R36 R43'.split(' '))
const qualityRules = new Set('R15 R16 R17 R18 R19 R20 R21 R22 R23 R26'.split(' '))
const transportRules = new Set('R05 R06 R07 R11 R16 R24 R25 R26 R29 R30'.split(' '))
const warehouseItemRules = new Set('R15 R17 R18 R19 R20 R21 R22 R23'.split(' '))
const warehouseOrderRules = new Set('R30 R36 R37 R38 R39'.split(' '))
const releaseGateRules = new Set('R08 R30 R36 R37 R38 R39 R40 R41'.split(' '))

interface BuilderInput {
  readonly detail: CaseDetail
  readonly order: OrderData
  readonly domain: DomainView
  readonly lookup: ReferenceLookup
  readonly ruleMap: ReadonlyMap<string, RuleInfo>
  readonly task?: HumanTask
}

function joinUnique(values: readonly (string | undefined)[], fallback: string): string {
  const unique = [...new Set(values.filter((value): value is string => Boolean(value)))]
  return unique.length > 0 ? unique.join(', ') : fallback
}

function buildComplianceContext(input: BuilderInput): DecisionContext {
  const { detail, order, lookup, ruleMap, task } = input
  const items = scopedCargoItems(order, task)
  const legs = order.legs ?? []
  const currency = order.quote?.currency ?? 'NZD'
  const r42 = findOutcome(detail.outcomes, 'R42', items[0]?.cargoItemId)
  const r12 = findOutcome(detail.outcomes, 'R12')

  const metrics: ContextMetric[] = [
    { label: 'Destination', value: order.destinationCountry ?? '—' },
    { label: 'Origin', value: legs[0]?.origin ?? '—' },
    { label: 'Handover', value: handoverLabel(order.handover) },
    { label: 'Commodity', value: r42?.observedValue ? String(r42.observedValue) : '—' },
    {
      label: 'Controlled class',
      value: joinUnique(
        items.map((i) => i.controlledClass),
        'None',
      ),
    },
    {
      label: 'Categories',
      value: joinUnique(
        items.flatMap((i) => i.declaredCategories ?? []),
        '—',
      ),
    },
    {
      label: 'Carrier(s)',
      value: joinUnique(
        legs.map((l) => carrierDisplay(l.carrierId, lookup)),
        '—',
      ),
    },
    outcomeMetric('Mixing (R12)', r12),
  ]

  const records = [
    ...cargoRecordsFor(items, order.warehouseRecords ?? []),
    ...documentRecordsFor(scopedDocuments(order, task)),
  ]
  const checks = selectChecks({
    outcomes: detail.outcomes,
    ruleMap,
    currency,
    task,
    matchRule: (ruleId) => complianceRules.has(ruleId) || ruleId.startsWith('DEST-'),
  })

  return {
    icon: 'shield',
    title: 'Compliance & regulatory basis',
    tooltip:
      'Destination, cargo classification, controlled-goods documents, carrier qualification, and compliance checks.',
    metrics,
    records,
    checks,
  }
}

function creditHeadroomMetric(r32: RuleOutcome | undefined, currency: string): ContextMetric {
  const tone: BadgeVariant = r32 ? statusToneOf(r32.status) : 'neutral'
  if (typeof r32?.observedValue !== 'number') {
    return {
      label: 'Credit headroom',
      value: r32 ? checkStatusLabels[r32.status] : '—',
      tone,
    }
  }
  const value =
    r32.observedValue >= 0
      ? `+${moneyOf(r32.observedValue, currency)}`
      : `Over by ${moneyOf(Math.abs(r32.observedValue), currency)}`
  return { label: 'Credit headroom', value, tone }
}

function thresholdMetrics(
  ruleMap: ReadonlyMap<string, RuleInfo>,
  extraCents: number,
  r33: RuleOutcome | undefined,
  currency: string,
): ContextMetric[] {
  const result: ContextMetric[] = []
  const surchargeThreshold = ruleParamNumber(ruleMap, 'R35', 'extraCostApprovalThresholdCents')
  const exceptionLimit = ruleParamNumber(ruleMap, 'R33', 'creditExceptionLimitCents')
  if (surchargeThreshold !== undefined && extraCents > 0) {
    result.push({ label: 'Surcharge threshold', value: moneyOf(surchargeThreshold, currency) })
  }
  if (exceptionLimit !== undefined && r33) {
    result.push({
      label: 'Exception cap',
      value: moneyOf(exceptionLimit, currency),
      tone: statusToneOf(r33.status),
    })
  }
  return result
}

function buildCommercialContext(input: BuilderInput): DecisionContext {
  const { detail, order, lookup, ruleMap, task } = input
  const currency = order.quote?.currency ?? 'NZD'
  const baseCents = order.quote?.amountCents ?? 0
  const extraCents = order.quote?.extraCostCents ?? 0
  const r31 = findOutcome(detail.outcomes, 'R31')
  const r32 = findOutcome(detail.outcomes, 'R32')
  const r33 = findOutcome(detail.outcomes, 'R33')

  const metrics: ContextMetric[] = [
    { label: 'Customer', value: customerDisplay(order, lookup) },
    outcomeMetric('Account (R31)', r31),
    { label: 'Base quote', value: moneyOf(baseCents, currency) },
    {
      label: 'Extra cost',
      value: moneyOf(extraCents, currency),
      tone: extraCents > 0 ? 'warning' : 'neutral',
    },
    { label: 'Order total', value: moneyOf(baseCents + extraCents, currency) },
    creditHeadroomMetric(r32, currency),
    ...thresholdMetrics(ruleMap, extraCents, r33, currency),
  ]

  const checks = selectChecks({
    outcomes: detail.outcomes,
    ruleMap,
    currency,
    task,
    matchRule: (ruleId) => commercialRules.has(ruleId) || ruleId.startsWith('CUST-'),
  })

  return {
    icon: 'clipboard',
    title: 'Commercial & credit basis',
    tooltip:
      'Customer account standing, quote and surcharge breakdown, credit headroom, and commercial rule checks.',
    metrics,
    records: buildCustomerRestrictionRecord('Customer restrictions', order, lookup, true),
    checks,
  }
}

function sensorMetric(wh: WarehouseRecordData | undefined): ContextMetric {
  if (!wh?.sensor) return { label: 'Sensor', value: 'No sensor record', tone: 'warning' }
  const state = wh.sensor.calibrated ? 'Calibrated' : 'Uncalibrated'
  return {
    label: 'Sensor',
    value: `${wh.sensor.sensorId} · ${state}`,
    tone: wh.sensor.calibrated ? 'success' : 'warning',
  }
}

function excursionMetric(
  r19: RuleOutcome | undefined,
  tolerance: number | undefined,
): ContextMetric {
  const tone = r19 ? statusToneOf(r19.status) : 'neutral'
  if (typeof r19?.observedValue !== 'number') {
    return { label: 'Excursion (R19)', value: '—', tone }
  }
  const suffix = tolerance === undefined ? '' : ` (limit ${tolerance} min)`
  return { label: 'Excursion (R19)', value: `${r19.observedValue} min${suffix}`, tone }
}

function riskSignalMetric(r18: RuleOutcome | undefined): ContextMetric {
  const raw = r18?.observedValue ? String(r18.observedValue) : ''
  return {
    label: 'Inspection (R18)',
    value: riskSignalNames[raw] ?? (raw || '—'),
    tone: r18 ? statusToneOf(r18.status) : 'neutral',
  }
}

function buildQualityContext(input: BuilderInput): DecisionContext {
  const { detail, order, ruleMap, task } = input
  const items = scopedCargoItems(order, task)
  const primary = items[0]
  const wh = (order.warehouseRecords ?? []).find(
    (entry) => entry.cargoItemId === primary?.cargoItemId,
  )
  const tempStats = summarizeTemperatures(wh?.temperatureReadings ?? [], primary?.temperatureRange)
  const r18 = findOutcome(detail.outcomes, 'R18', primary?.cargoItemId)
  const r19 = findOutcome(detail.outcomes, 'R19', primary?.cargoItemId)
  const tolerance = ruleParamNumber(ruleMap, 'R19', 'excursionToleranceMinutes')

  const metrics: ContextMetric[] = [
    { label: 'Target band', value: formatTempBand(primary?.temperatureRange) },
    sensorMetric(wh),
    { label: 'Last reading', value: formatUtcShort(wh?.sensor?.lastRecordAt) },
    {
      label: 'Observed range',
      value: tempStats.minMax,
      tone: tempStats.excursions > 0 ? 'warning' : 'neutral',
    },
    excursionMetric(r19, tolerance),
    riskSignalMetric(r18),
  ]

  const checks = selectChecks({
    outcomes: detail.outcomes,
    ruleMap,
    currency: order.quote?.currency ?? 'NZD',
    task,
    matchRule: (ruleId) => qualityRules.has(ruleId) || ruleId.includes('PHARMA'),
  })

  return {
    icon: 'alert',
    title: 'Cold-chain & quality basis',
    tooltip:
      'Target temperature range, sensor calibration, observed excursions, inspection notes, and quality checks.',
    metrics,
    records: cargoRecordsFor(items, order.warehouseRecords ?? []),
    checks,
  }
}

function warehouseItemMetrics(primary: CargoItemData): ContextMetric[] {
  const qtyText = primary.quantity === undefined ? '—' : String(primary.quantity)
  const specialLabel = primary.temperatureRange ? 'Target temp' : 'Controlled'
  const specialValue = primary.temperatureRange
    ? formatTempBand(primary.temperatureRange)
    : (primary.controlledClass ?? 'None')
  return [
    { label: 'Cargo item', value: primary.cargoItemId },
    { label: 'Categories', value: primary.declaredCategories?.join(', ') ?? '—' },
    { label: 'Quantity', value: qtyText },
    { label: 'Weight', value: formatWeightKg(primary.weightGrams) },
    { label: 'Dimensions', value: formatDimensions(primary.dimensionsMillimetres) },
    { label: specialLabel, value: specialValue },
  ]
}

function warehouseOrderMetrics(
  order: OrderData,
  items: readonly CargoItemData[],
  lookup: ReferenceLookup,
): ContextMetric[] {
  const totalWeight = items.reduce((sum, item) => sum + (item.weightGrams ?? 0), 0)
  return [
    { label: 'Customer', value: customerDisplay(order, lookup) },
    { label: 'Destination', value: order.destinationCountry ?? '—' },
    { label: 'Handover', value: handoverLabel(order.handover) },
    { label: 'Delivery window', value: formatWindow(order.deliveryWindow) },
    {
      label: 'Cargo total',
      value: `${countOf(items.length, 'item')} · ${formatWeightKg(totalWeight)}`,
    },
    { label: 'Route', value: formatRouteSummary(order.legs ?? []) },
  ]
}

function buildWarehouseContext(input: BuilderInput): DecisionContext {
  const { detail, order, lookup, ruleMap, task } = input
  const items = scopedCargoItems(order, task)
  const isItemScope = task?.scope.kind === 'cargoItem' && items[0] !== undefined
  const metrics =
    isItemScope && items[0]
      ? warehouseItemMetrics(items[0])
      : warehouseOrderMetrics(order, items, lookup)

  const records = [
    ...cargoRecordsFor(items, order.warehouseRecords ?? []),
    ...buildCustomerRestrictionRecord('Customer delivery note', order, lookup, false),
  ]

  const checks = selectChecks({
    outcomes: detail.outcomes,
    ruleMap,
    currency: order.quote?.currency ?? 'NZD',
    task,
    matchRule: (ruleId) =>
      isItemScope
        ? warehouseItemRules.has(ruleId)
        : warehouseOrderRules.has(ruleId) || ruleId.startsWith('CUST-'),
  })

  return {
    icon: 'package',
    title: 'Warehouse & handling basis',
    tooltip:
      'Scoped cargo item dimensions, weight, handling requirements, inspection records, and readiness checks.',
    metrics,
    records,
    checks,
  }
}

function buildTransportContext(input: BuilderInput): DecisionContext {
  const { detail, order, lookup, ruleMap, task } = input
  const legs = [...(order.legs ?? [])].sort((a, b) => (a.sequence ?? 0) - (b.sequence ?? 0))
  const items = order.cargoItems ?? []
  const totalWeight = items.reduce((sum, item) => sum + (item.weightGrams ?? 0), 0)

  const metrics: ContextMetric[] = [
    { label: 'Route', value: formatRouteSummary(legs) },
    { label: 'Delivery window', value: formatWindow(order.deliveryWindow) },
    { label: 'Handover', value: handoverLabel(order.handover) },
    { label: 'Total weight', value: formatWeightKg(totalWeight) },
    { label: 'Cargo', value: countOf(items.length, 'item') },
    {
      label: 'Categories',
      value: joinUnique(
        items.flatMap((item) => item.declaredCategories ?? []),
        '—',
      ),
    },
  ]

  const records: ContextRecord[] = legs.map((leg) => {
    const vehicle = leg.vehicleId ? lookup.vehicles.get(leg.vehicleId) : undefined
    const tempTag = vehicle?.temperatureControlled ? ' (temp-controlled)' : ''
    const fields: ContextMetric[] = [
      { label: 'Corridor', value: `${leg.origin ?? '—'} → ${leg.destination ?? '—'}` },
      {
        label: 'Schedule',
        value: `${formatUtcShort(leg.plannedDeparture)} → ${formatUtcShort(leg.plannedArrival)}`,
      },
      { label: 'Vehicle', value: `${leg.vehicleId ?? '—'}${tempTag}` },
    ]
    if (leg.transferHubId) {
      fields.push({ label: 'Transfer hub', value: leg.transferHubId })
    }
    return {
      title: `Leg ${leg.sequence ?? ''} · ${leg.legId}`.trim(),
      badge: carrierDisplay(leg.carrierId, lookup),
      badgeTone: 'neutral',
      fields,
    }
  })

  const checks = selectChecks({
    outcomes: detail.outcomes,
    ruleMap,
    currency: order.quote?.currency ?? 'NZD',
    task,
    matchRule: (ruleId) => transportRules.has(ruleId),
  })

  return {
    icon: 'arrow-right',
    title: 'Route & capacity basis',
    tooltip:
      'Planned transport legs, carrier and vehicle assignments, delivery window, cargo load, and route checks.',
    metrics,
    records,
    checks,
  }
}

function checksTone(counts: { failed: number; waiting: number }): BadgeVariant {
  if (counts.failed > 0) return 'destructive'
  if (counts.waiting > 0) return 'warning'
  return 'success'
}

function buildDispatcherContext(input: BuilderInput): DecisionContext {
  const { detail, order, lookup, ruleMap, domain } = input
  const items = order.cargoItems ?? []
  const currency = order.quote?.currency ?? 'NZD'
  const totalWeight = items.reduce((sum, item) => sum + (item.weightGrams ?? 0), 0)
  const totalValue = (order.quote?.amountCents ?? 0) + (order.quote?.extraCostCents ?? 0)
  const counts = summarizeOutcomes(detail.outcomes)
  const r40 = findOutcome(detail.outcomes, 'R40')
  const waitingText =
    detail.waitingOn.length === 0
      ? 'None'
      : detail.waitingOn.map((role) => domain.roleLabels[role] ?? role).join(', ')

  const metrics: ContextMetric[] = [
    r40
      ? outcomeMetric('Release gate (R40)', r40)
      : {
          label: 'Release gate (R40)',
          value: domain.statusLabels[detail.status] ?? detail.status,
          tone: 'neutral',
        },
    {
      label: 'Rule checks',
      value: `${counts.passed} pass · ${counts.failed} fail · ${counts.waiting} wait`,
      tone: checksTone(counts),
    },
    { label: 'Customer', value: customerDisplay(order, lookup) },
    { label: 'Destination', value: order.destinationCountry ?? '—' },
    { label: 'Route', value: formatRouteSummary(order.legs ?? []) },
    { label: 'Cargo', value: `${countOf(items.length, 'item')} · ${formatWeightKg(totalWeight)}` },
    { label: 'Order value', value: moneyOf(totalValue, currency) },
    {
      label: 'Waiting for',
      value: waitingText,
      tone: detail.waitingOn.length > 0 ? 'warning' : 'neutral',
    },
  ]

  const checks = selectChecks({
    outcomes: detail.outcomes,
    ruleMap,
    currency,
    matchRule: (ruleId, outcome) =>
      releaseGateRules.has(ruleId) || outcome.status === 'FAIL' || outcome.status === 'ERROR',
  })

  return {
    icon: 'check',
    title: 'Release readiness',
    tooltip:
      'Order-wide gate summary (R40), check counts, customer, route, cargo load, and pending blockers.',
    metrics,
    records: [],
    checks,
  }
}

const builders: Record<string, (input: BuilderInput) => DecisionContext> = {
  complianceReviewer: buildComplianceContext,
  commercialManager: buildCommercialContext,
  qualityReviewer: buildQualityContext,
  warehouseOperator: buildWarehouseContext,
  transportPlanner: buildTransportContext,
  dispatcher: buildDispatcherContext,
}

export function buildTaskDecisionContext(input: {
  task: HumanTask
  detail: CaseDetail
  domain: DomainView
  rules?: readonly RuleInfo[]
}): DecisionContext {
  return buildRoleDecisionContext({
    role: input.task.requiredRole,
    detail: input.detail,
    domain: input.domain,
    rules: input.rules,
    task: input.task,
  })
}

export function buildRoleDecisionContext(input: {
  role: Role
  detail: CaseDetail
  domain: DomainView
  rules?: readonly RuleInfo[]
  task?: HumanTask
}): DecisionContext {
  const builder = builders[input.role] ?? buildDispatcherContext
  const ruleMap = new Map((input.rules ?? []).map((rule) => [rule.ruleId, rule]))
  return builder({
    detail: input.detail,
    order: asOrderData(input.detail),
    domain: input.domain,
    lookup: readLookup(input.domain),
    ruleMap,
    task: input.task,
  })
}
