import { readFileSync } from 'node:fs'
import { type CheckScope, caseStatuses } from '@durable-jev/domain-contract'
import { z } from 'zod'
import { orderSchema } from './order.js'
import { roleSchema, ruleStatusSchema } from './vocabulary.js'

const materialStatusRenames = { READY_TO_DISPATCH: 'READY', DISPATCHED: 'COMPLETED' } as const

export const materialCaseStatusSchema = z
  .enum([
    ...caseStatuses,
    ...(Object.keys(materialStatusRenames) as (keyof typeof materialStatusRenames)[]),
  ])
  .transform((status) =>
    status in materialStatusRenames
      ? materialStatusRenames[status as keyof typeof materialStatusRenames]
      : (status as (typeof caseStatuses)[number]),
  )

const judgementSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('choice'),
    choice: z.string().min(1),
    probabilities: z.record(z.string(), z.number()).optional(),
    confidence: z.number().optional(),
  }),
  z.object({ kind: z.literal('noul'), probability: z.number().min(0).max(1) }),
])

const actorSchema = z.object({ id: z.string().min(1), role: roleSchema })

const decisionSchema = z.discriminatedUnion('type', [
  z.object({ type: z.enum(['approve', 'reject']), comment: z.string().optional() }),
  z.object({
    type: z.literal('complete'),
    fields: z.record(z.string(), z.string()),
    evidenceRefs: z.array(z.string()).default([]),
  }),
])

/** How a demo action is told to the audience: what happened, then what the engine does about it. */
const scene = {
  situation: z.string().min(1),
  outcome: z.array(z.string().min(1)).min(1),
}

const caseEventSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('expect'),
    label: z.string().min(1),
    orderStatus: materialCaseStatusSchema.optional(),
    statuses: z.record(z.string(), ruleStatusSchema).default({}),
    openTasks: z.array(z.string()).optional(),
    reused: z.array(z.string()).optional(),
    invalidatedBy: z.record(z.string(), z.string()).optional(),
    investigation: z
      .object({
        status: z.string().min(1),
        offerId: z.string().min(1).optional(),
        extraCostCents: z.number().int().optional(),
      })
      .optional(),
  }),
  z.object({
    kind: z.literal('act'),
    label: z.string().min(1),
    task: z.string().min(1),
    actor: actorSchema,
    decision: decisionSchema,
    expectRefusal: z.string().optional(),
  }),
  z.object({
    kind: z.literal('revise'),
    label: z.string().min(1),
    ...scene,
    patch: z.record(z.string(), z.unknown()),
  }),
  z.object({
    kind: z.literal('incident'),
    label: z.string().min(1),
    ...scene,
    incident: z.object({ type: z.literal('carrierCancelled'), legId: z.string().min(1) }),
  }),
  z.object({
    kind: z.literal('decideProposal'),
    label: z.string().min(1),
    actor: actorSchema,
    decision: z.enum(['confirm', 'reject']),
    expectRefusal: z.string().optional(),
  }),
  z.object({
    kind: z.literal('dispatch'),
    label: z.string().min(1),
    actor: actorSchema,
    expectRefusal: z.boolean().default(false),
  }),
  z.object({
    kind: z.literal('advanceClock'),
    label: z.string().min(1),
    hours: z.number().positive(),
  }),
])

export type CaseEvent = z.infer<typeof caseEventSchema>

const caseFileSchema = z
  .object({
    story: z.string().min(1),
    reviewStatus: z.enum(['draft', 'reviewed']),
    shipment: orderSchema,
    scriptedJudgements: z.array(
      z.object({
        questionId: z.string().min(1),
        inputHash: z.string().min(1).optional(),
        stateIncludes: z.string().min(1).optional(),
        judgement: judgementSchema,
      }),
    ),
    events: z.array(caseEventSchema).default([]),
  })
  .transform(({ shipment, ...rest }) => ({ ...rest, order: shipment }))

/** A case file of the materials; the file names its order `shipment`, the code calls it `order`. */
export type CaseFile = z.infer<typeof caseFileSchema>

export function parseCaseFile(file: unknown): CaseFile {
  return caseFileSchema.parse(file)
}

export function loadCaseFile(path: string): CaseFile {
  return parseCaseFile(JSON.parse(readFileSync(path, 'utf8')))
}

/** How case files name a rule result or task: `R13@ITEM-1`, `R29@LEG-1`, or `R40` for the order. */
export function caseEventKey(ruleId: string, scope: CheckScope): string {
  if (scope.kind === 'cargoItem') return `${ruleId}@${scope.cargoItemId}`
  if (scope.kind === 'leg') return `${ruleId}@${scope.legId}`
  return ruleId
}
