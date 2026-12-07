import { type CheckStatus, ruleStatuses } from '@durable-jev/domain-contract'
import { z } from 'zod'

export const roles = [
  'transportPlanner',
  'complianceReviewer',
  'qualityReviewer',
  'commercialManager',
  'warehouseOperator',
  'dispatcher',
  'technicalEvaluator',
] as const

export const roleSchema = z.enum(roles)

/** The statuses of a rule result, as the rule engine reports them. */
export const ruleStatusSchema = z.enum(ruleStatuses as readonly [CheckStatus, ...CheckStatus[]])

export const completion = { gateRule: 'R40', role: 'dispatcher' } as const
