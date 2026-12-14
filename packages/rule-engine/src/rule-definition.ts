import {
  agentIdSchema,
  evaluationKindSchema,
  judgeNameSchema,
  roleSchema,
  ruleIdSchema,
} from '@durable-jev/contracts'
import { z } from 'zod'
import { expressionSchema } from './expression.js'

const ruleScopeSchema = z.string().regex(/^[a-z][a-zA-Z0-9]*$/)
export type RuleScope = z.infer<typeof ruleScopeSchema>

const invalidationTriggerSchema = z.string().min(1)
export type InvalidationTrigger = z.infer<typeof invalidationTriggerSchema>

const humanGateSchema = z.object({
  taskType: z.enum(['APPROVAL', 'OPERATION']),
  steps: z
    .array(z.object({ requiredRole: roleSchema, appliesWhen: expressionSchema.optional() }))
    .min(1)
    .max(3),
  mode: z.enum(['sequential', 'parallel']),
  distinctActors: z.boolean(),
  evidenceRequirements: z.array(z.string().min(1)),
  expiresAfterHours: z.number().positive(),
})
export type HumanGate = z.infer<typeof humanGateSchema>

const expressionRuleSchema = z.object({
  passWhen: z.string().min(1),
  observe: z.string().min(1).optional(),
})

const probabilityThresholdSchema = z.union([z.number().min(0).max(1), z.string().min(1)])

const lookupTableSchema = z.object({
  categories: z.string().min(1),
  qualifications: z.string().min(1),
})

const judgementRuleSchema = z.object({
  promptVersion: z.string().min(1),
  judge: judgeNameSchema.optional(),
  question: z.discriminatedUnion('kind', [
    z.object({
      kind: z.literal('choice'),
      text: z.string().min(1),
      options: z.record(z.string(), z.string().min(1)),
    }),
    z.object({ kind: z.literal('noul'), text: z.string().min(1) }),
    z.object({ kind: z.literal('open'), text: z.string().min(1) }),
  ]),
  state: z.record(z.string(), z.string().min(1)),
  passWhen: z.union([
    z.object({ choiceIn: z.array(z.string().min(1)).min(1) }),
    z.object({ probabilityAtLeast: probabilityThresholdSchema }),
    z.object({ probabilityAtMost: probabilityThresholdSchema }),
    // Classification: every label at or above the threshold is selected; the rule always passes.
    z.object({ selectChoicesAtLeast: probabilityThresholdSchema }),
    z.object({ confidenceAtLeast: probabilityThresholdSchema }),
  ]),
  whenUncertain: z
    .object({ requiredRole: roleSchema, expiresAfterHours: z.number().positive() })
    .optional(),
})
export type JudgementRule = z.infer<typeof judgementRuleSchema>

/** Index keys of an extension rule: it is selected only when every declared dimension matches. */
const applicabilitySchema = z.record(z.string().min(1), z.array(z.string().min(1)).min(1))
export const ruleDefinitionSchema = z.object({
  ruleId: ruleIdSchema,
  version: z.string().min(1),
  title: z.string().min(1),
  owner: agentIdSchema,
  scope: ruleScopeSchema,
  applicability: applicabilitySchema.optional(),
  appliesWhen: expressionSchema.optional(),
  dependsOn: z.array(ruleIdSchema),
  evaluation: z.object({ kind: evaluationKindSchema, ref: z.string().min(1) }),
  combiner: expressionSchema.optional(),
  expression: expressionRuleSchema.optional(),
  lookupTable: lookupTableSchema.optional(),
  judgement: judgementRuleSchema.optional(),
  unknownPolicy: z.enum(['block', 'escalateToHuman']),
  inputPaths: z.array(z.string().min(1)),
  parameters: z.array(z.string().min(1)),
  humanGate: humanGateSchema.optional(),
  invalidationTriggers: z.array(invalidationTriggerSchema),
})
export type RuleDefinition = z.infer<typeof ruleDefinitionSchema>

const lookupTableEntrySchema = z.object({
  categories: z.tuple([z.string().min(1), z.string().min(1)]),
  outcome: z.enum(['allowed', 'forbidden', 'requiresQualification']),
  qualification: z.string().min(1).optional(),
})
export type LookupTableEntry = z.infer<typeof lookupTableEntrySchema>

export const ruleSetSchema = z.object({
  ruleSetVersion: z.string().min(1),
  rootScope: ruleScopeSchema,
  rules: z.array(ruleDefinitionSchema).min(1),
  lookupTable: z.array(lookupTableEntrySchema).default([]),
  selection: z
    .object({
      classifierRuleId: ruleIdSchema,
      scope: ruleScopeSchema,
      dimension: z.string().min(1),
    })
    .optional(),
})
export type RuleSet = z.infer<typeof ruleSetSchema>
