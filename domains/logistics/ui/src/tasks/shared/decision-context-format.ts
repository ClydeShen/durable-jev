import type {
  CaseDetail,
  CheckScope,
  CheckStatus,
  DomainView,
  HumanTask,
  RuleInfo,
  RuleOutcome,
} from '@durable-jev/agent-api'
import { checkStatusLabels, countOf, moneyOf } from '@durable-jev/agent-client'
import type { BadgeVariant } from '../../components/ui/badge'
import type { IconName } from '../../components/ui/icon'

export interface ContextMetric {
  readonly label: string
  readonly value: string
  readonly tone?: BadgeVariant
}

export interface ContextRecord {
  readonly title: string
  readonly badge?: string
  readonly badgeTone?: BadgeVariant
  readonly fields: readonly ContextMetric[]
  readonly note?: string
}

export interface ContextCheck {
  readonly ruleId: string
  readonly scopeLabel?: string
  readonly title: string
  readonly status: CheckStatus
  readonly detail?: string
}

export interface DecisionContext {
  readonly icon: IconName
  readonly title: string
  readonly tooltip: string
  readonly metrics: readonly ContextMetric[]
  readonly records: readonly ContextRecord[]
  readonly checks: readonly ContextCheck[]
}

export interface TempRange {
  minDeciCelsius: number
  maxDeciCelsius: number
}

export interface CargoItemData {
  cargoItemId: string
  description?: string
  declaredCategories?: string[]
  controlledClass?: string
  quantity?: number
  weightGrams?: number
  dimensionsMillimetres?: { length: number; width: number; height: number }
  temperatureRange?: TempRange
}

export interface LegData {
  legId: string
  sequence?: number
  origin?: string
  destination?: string
  transferHubId?: string
  carrierId?: string
  vehicleId?: string
  plannedDeparture?: string
  plannedArrival?: string
}

export interface DocumentData {
  documentId: string
  kind: string
  cargoItemId?: string
  version?: number
  text?: string
  source?: string
}

export interface WarehouseRecordData {
  cargoItemId: string
  inspectionNote?: string
  sensor?: { sensorId: string; calibrated: boolean; lastRecordAt: string }
  temperatureReadings?: { at: string; deciCelsius: number }[]
}

export interface OrderData {
  shipmentId?: string
  customerId?: string
  destinationCountry?: string
  handover?: string
  deliveryWindow?: { from?: string; to?: string }
  quote?: { amountCents?: number; extraCostCents?: number; currency?: string }
  cargoItems?: CargoItemData[]
  legs?: LegData[]
  documents?: DocumentData[]
  warehouseRecords?: WarehouseRecordData[]
}

interface CustomerOption {
  customerId: string
  name: string
  restrictions?: string
}

interface CarrierOption {
  carrierId: string
  name: string
}

interface VehicleOption {
  vehicleId: string
  carrierId: string
  temperatureControlled?: boolean
}

export interface ReferenceLookup {
  readonly customers: ReadonlyMap<string, CustomerOption>
  readonly carriers: ReadonlyMap<string, CarrierOption>
  readonly vehicles: ReadonlyMap<string, VehicleOption>
}

const handoverNames: Record<string, string> = {
  dock: 'Loading dock',
  curbside: 'Curbside',
  customerSite: 'Customer site',
}

const documentKindNames: Record<string, string> = {
  transportInstructions: 'Transport instructions',
  packingList: 'Packing list',
  safetyDataSheet: 'Safety data sheet',
  inspectionChecklist: 'Inspection checklist',
  temperatureLog: 'Temperature log',
  customerRestrictions: 'Customer restrictions',
  controlledDeclaration: 'Controlled declaration',
  importPermit: 'Import permit',
  productRegistration: 'Product registration',
  healthCertificate: 'Health certificate',
  certificateOfOrigin: 'Certificate of origin',
  batteryTestSummary: 'Battery test summary',
  commercialInvoice: 'Commercial invoice',
}

export function readLookup(domain: DomainView): ReferenceLookup {
  const raw = (domain.entryForm?.options ?? {}) as {
    customers?: CustomerOption[]
    carriers?: CarrierOption[]
    vehicles?: VehicleOption[]
  }
  return {
    customers: new Map((raw.customers ?? []).map((item) => [item.customerId, item])),
    carriers: new Map((raw.carriers ?? []).map((item) => [item.carrierId, item])),
    vehicles: new Map((raw.vehicles ?? []).map((item) => [item.vehicleId, item])),
  }
}

export function handoverLabel(handover: string | undefined): string {
  if (!handover) return '—'
  return handoverNames[handover] ?? handover
}

export function formatWeightKg(grams: number | undefined): string {
  if (grams === undefined) return '—'
  const kg = grams / 1000
  return `${Number.isInteger(kg) ? kg.toFixed(0) : kg.toFixed(1)} kg`
}

export function formatTempBand(range: TempRange | undefined): string {
  if (!range) return '—'
  return `${(range.minDeciCelsius / 10).toFixed(1)}–${(range.maxDeciCelsius / 10).toFixed(1)} °C`
}

export function formatUtcShort(raw: string | undefined): string {
  if (!raw) return '—'
  if (raw.length < 16) return raw
  return `${raw.slice(5, 10)} ${raw.slice(11, 16)} UTC`
}

export function formatWindow(window: OrderData['deliveryWindow']): string {
  if (!window?.from && !window?.to) return '—'
  return `${formatUtcShort(window?.from)} → ${formatUtcShort(window?.to)}`
}

export function formatDimensions(dims: CargoItemData['dimensionsMillimetres']): string {
  if (!dims) return '—'
  return `${dims.length} × ${dims.width} × ${dims.height} mm`
}

export function formatRouteSummary(legs: readonly LegData[]): string {
  const first = legs[0]
  const last = legs[legs.length - 1]
  if (!first || !last) return '—'
  const origin = first.origin ?? '—'
  const destination = last.destination ?? '—'
  if (legs.length === 1) return `${origin} → ${destination}`
  return `${origin} → ${destination} (${countOf(legs.length, 'leg')})`
}

export function customerDisplay(order: OrderData, lookup: ReferenceLookup): string {
  if (!order.customerId) return '—'
  const match = lookup.customers.get(order.customerId)
  return match ? `${match.name} (${order.customerId})` : order.customerId
}

export function carrierDisplay(carrierId: string | undefined, lookup: ReferenceLookup): string {
  if (!carrierId) return '—'
  const match = lookup.carriers.get(carrierId)
  return match ? `${match.name} (${carrierId})` : carrierId
}

export function statusToneOf(status: CheckStatus): BadgeVariant {
  if (status === 'PASS') return 'success'
  if (status === 'FAIL' || status === 'ERROR') return 'destructive'
  if (status === 'WAITING_HUMAN' || status === 'BLOCKED_DEPENDENCY' || status === 'INVALIDATED') {
    return 'warning'
  }
  return 'neutral'
}

export function outcomeMetric(label: string, outcome: RuleOutcome | undefined): ContextMetric {
  if (!outcome) return { label, value: '—', tone: 'neutral' }
  return {
    label,
    value: checkStatusLabels[outcome.status] ?? outcome.status,
    tone: statusToneOf(outcome.status),
  }
}

function scopeMatchesTask(scope: CheckScope, task: HumanTask | undefined): boolean {
  if (!task || task.scope.kind === 'order' || scope.kind === 'order') return true
  if (task.scope.kind === 'cargoItem' && scope.kind === 'cargoItem') {
    return scope.cargoItemId === task.scope.cargoItemId
  }
  if (task.scope.kind === 'leg' && scope.kind === 'leg') {
    return scope.legId === task.scope.legId
  }
  return true
}

function scopeLabelOf(scope: CheckScope): string | undefined {
  if (scope.kind === 'cargoItem' && scope.cargoItemId) return String(scope.cargoItemId)
  if (scope.kind === 'leg' && scope.legId) return String(scope.legId)
  return undefined
}

function formatObservedValue(outcome: RuleOutcome, currency: string): string | undefined {
  if (outcome.invalidatedBy) return `Invalidated: ${outcome.invalidatedBy}`
  if (outcome.error) return outcome.error
  if (outcome.observedValue === undefined || outcome.observedValue === null) return undefined
  if (outcome.ruleId === 'R19' && typeof outcome.observedValue === 'number') {
    return `${outcome.observedValue} min`
  }
  if (
    (outcome.ruleId === 'R32' || outcome.ruleId === 'R33') &&
    typeof outcome.observedValue === 'number'
  ) {
    return moneyOf(Math.abs(outcome.observedValue), currency)
  }
  if (Array.isArray(outcome.observedValue)) {
    return outcome.observedValue.map(String).join(', ')
  }
  return String(outcome.observedValue)
}

export function selectChecks(input: {
  outcomes: readonly RuleOutcome[]
  ruleMap: ReadonlyMap<string, RuleInfo>
  currency: string
  task?: HumanTask
  matchRule(ruleId: string, outcome: RuleOutcome): boolean
}): ContextCheck[] {
  return input.outcomes
    .filter(
      (outcome) =>
        !outcome.filtered &&
        outcome.status !== 'NOT_APPLICABLE' &&
        scopeMatchesTask(outcome.scope, input.task) &&
        input.matchRule(outcome.ruleId, outcome),
    )
    .map((outcome) => ({
      ruleId: outcome.ruleId,
      scopeLabel: scopeLabelOf(outcome.scope),
      title: input.ruleMap.get(outcome.ruleId)?.title ?? outcome.ruleId,
      status: outcome.status,
      detail: formatObservedValue(outcome, input.currency),
    }))
}

export function findOutcome(
  outcomes: readonly RuleOutcome[],
  ruleId: string,
  cargoItemId?: string,
): RuleOutcome | undefined {
  return outcomes.find((entry) => {
    if (entry.ruleId !== ruleId || entry.filtered || entry.status === 'NOT_APPLICABLE') {
      return false
    }
    if (!cargoItemId) return true
    return entry.scope.kind === 'order' || entry.scope.cargoItemId === cargoItemId
  })
}

export function ruleParamNumber(
  ruleMap: ReadonlyMap<string, RuleInfo>,
  ruleId: string,
  param: string,
): number | undefined {
  const raw = ruleMap.get(ruleId)?.parameters[param]
  return typeof raw === 'number' ? raw : undefined
}

export function scopedCargoItems(order: OrderData, task: HumanTask | undefined): CargoItemData[] {
  const items = order.cargoItems ?? []
  const targetId = task?.scope.kind === 'cargoItem' ? task.scope.cargoItemId : undefined
  if (!targetId) return items
  const matched = items.filter((item) => item.cargoItemId === targetId)
  return matched.length > 0 ? matched : items
}

export function scopedDocuments(order: OrderData, task: HumanTask | undefined): DocumentData[] {
  const docs = order.documents ?? []
  const targetId = task?.scope.kind === 'cargoItem' ? task.scope.cargoItemId : undefined
  if (!targetId) return docs
  const matched = docs.filter((doc) => !doc.cargoItemId || doc.cargoItemId === targetId)
  return matched.length > 0 ? matched : docs
}

export function cargoRecordsFor(
  items: readonly CargoItemData[],
  warehouseRecords: readonly WarehouseRecordData[],
): ContextRecord[] {
  const byItem = new Map(warehouseRecords.map((entry) => [entry.cargoItemId, entry]))
  return items.map((item) => {
    const wh = byItem.get(item.cargoItemId)
    const fields: ContextMetric[] = [
      { label: 'Description', value: item.description ?? '—' },
      { label: 'Quantity', value: item.quantity === undefined ? '—' : String(item.quantity) },
      { label: 'Weight', value: formatWeightKg(item.weightGrams) },
      { label: 'Dimensions', value: formatDimensions(item.dimensionsMillimetres) },
    ]
    if (item.temperatureRange) {
      fields.push({ label: 'Target temp', value: formatTempBand(item.temperatureRange) })
    }
    if (item.controlledClass) {
      fields.push({ label: 'Controlled class', value: item.controlledClass })
    }
    return {
      title: item.cargoItemId,
      badge: item.declaredCategories?.join(', ') ?? '—',
      badgeTone: item.controlledClass ? 'warning' : 'neutral',
      fields,
      note: wh?.inspectionNote,
    }
  })
}

export function documentRecordsFor(docs: readonly DocumentData[]): ContextRecord[] {
  return docs.map((doc) => ({
    title: documentKindNames[doc.kind] ?? doc.kind,
    badge: `v${doc.version ?? 1} · ${doc.source ?? 'uploaded'}`,
    badgeTone: 'info',
    fields: doc.cargoItemId ? [{ label: 'Cargo item', value: doc.cargoItemId }] : [],
    note: doc.text,
  }))
}

function isOutOfRange(deciCelsius: number, range: TempRange | undefined): boolean {
  if (!range) return false
  return deciCelsius < range.minDeciCelsius || deciCelsius > range.maxDeciCelsius
}

export function summarizeTemperatures(
  readings: readonly { at: string; deciCelsius: number }[],
  range: TempRange | undefined,
): { minMax: string; excursions: number } {
  if (readings.length === 0) return { minMax: '—', excursions: 0 }
  const values = readings.map((entry) => entry.deciCelsius)
  const min = Math.min(...values)
  const max = Math.max(...values)
  const excursions = readings.filter((entry) => isOutOfRange(entry.deciCelsius, range)).length
  return {
    minMax: `${(min / 10).toFixed(1)}–${(max / 10).toFixed(1)} °C (${readings.length})`,
    excursions,
  }
}

type OutcomeBucket = 'passed' | 'failed' | 'waiting' | 'blocked'

const outcomeBuckets: Record<CheckStatus, OutcomeBucket> = {
  PASS: 'passed',
  FAIL: 'failed',
  ERROR: 'failed',
  WAITING_HUMAN: 'waiting',
  UNKNOWN: 'blocked',
  NOT_APPLICABLE: 'blocked',
  BLOCKED_DEPENDENCY: 'blocked',
  INVALIDATED: 'blocked',
}

export function summarizeOutcomes(outcomes: readonly RuleOutcome[]): {
  passed: number
  failed: number
  waiting: number
  blocked: number
} {
  const counts = { passed: 0, failed: 0, waiting: 0, blocked: 0 }
  for (const outcome of outcomes) {
    if (outcome.filtered || outcome.status === 'NOT_APPLICABLE') continue
    counts[outcomeBuckets[outcome.status]] += 1
  }
  return counts
}

export function buildCustomerRestrictionRecord(
  title: string,
  order: OrderData,
  lookup: ReferenceLookup,
  includeHandover: boolean,
): ContextRecord[] {
  const customer = order.customerId ? lookup.customers.get(order.customerId) : undefined
  if (!customer?.restrictions) return []
  return [
    {
      title,
      badge: customer.customerId,
      badgeTone: 'info',
      fields: includeHandover ? [{ label: 'Handover', value: handoverLabel(order.handover) }] : [],
      note: customer.restrictions,
    },
  ]
}

export function asOrderData(detail: CaseDetail): OrderData {
  return detail.caseData as OrderData
}
