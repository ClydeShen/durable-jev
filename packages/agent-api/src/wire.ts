import { z } from 'zod'

/** A value the domain owns: the API only promises it is a JSON object. */
const domainOwned = (description: string) =>
  z.custom<object>((value) => typeof value === 'object' && value !== null).meta({ description })

export const checkStatusSchema = z
  .enum([
    'PASS',
    'FAIL',
    'UNKNOWN',
    'NOT_APPLICABLE',
    'ERROR',
    'BLOCKED_DEPENDENCY',
    'WAITING_HUMAN',
    'INVALIDATED',
  ])
  .meta({ id: 'CheckStatus', description: 'The result of one rule on one scope.' })

export const evaluationKindSchema = z
  .enum(['expression', 'code', 'lookupTable', 'judgement', 'humanGate', 'combinator'])
  .meta({ id: 'EvaluationKind', description: 'How a rule gets its result.' })

export const judgeNameSchema = z
  .enum(['scripted', 'jev', 'llm'])
  .meta({ id: 'JudgeName', description: 'The judge a judgement rule names.' })

export const questionKindSchema = z
  .enum(['choice', 'noul', 'open'])
  .meta({ id: 'QuestionKind', description: 'The kind of question a judgement rule asks.' })

export const roleSchema = z
  .string()
  .meta({ description: 'A role a person acts in; the domain defines the names.' })

export const checkScopeSchema = z.object({ kind: z.string() }).catchall(z.string()).meta({
  id: 'CheckScope',
  description:
    'What a check ran on: `kind` names the scope, the other keys carry its entity identifiers.',
})

export const ruleOutcomeSchema = z
  .object({
    ruleId: z.string(),
    scope: checkScopeSchema,
    status: checkStatusSchema,
    observedValue: z.unknown().optional(),
    blockedBy: z.array(z.string()),
    inputFingerprint: z.string(),
    reused: z.boolean().optional(),
    invalidatedBy: z.string().optional(),
    error: z.string().optional(),
    filtered: z.literal(true).optional().meta({
      description:
        'Set when rule selection filtered this extension rule out without evaluating it.',
    }),
  })
  .meta({ id: 'RuleOutcome', description: "One rule's result on one scope." })

const valueTestSchema = z
  .union([z.string(), z.number(), z.boolean()])
  .meta({ description: 'A value a rule observes.' })

const observedSchema = z.union([
  z.object({ op: z.literal('observed'), ruleId: z.string(), equals: valueTestSchema }),
  z.object({ op: z.literal('observed'), ruleId: z.string(), includes: valueTestSchema }),
])

type RuleExpression =
  | { op: 'ref'; ruleId: string }
  | { op: 'feel'; expression: string }
  | ({ op: 'observed'; ruleId: string } & (
      | { equals: string | number | boolean }
      | { includes: string | number | boolean }
    ))
  | { op: 'and'; of: RuleExpression[] }
  | { op: 'or'; of: RuleExpression[] }
  | { op: 'not'; of: RuleExpression }
  | { op: 'ifThen'; condition: RuleExpression; consequence: RuleExpression }
  | { op: 'allOf'; scope: string; of: RuleExpression }
  | { op: 'anyOf'; scope: string; of: RuleExpression }

const ruleExpressionSchema: z.ZodType<RuleExpression> = z
  .union([
    z.object({ op: z.literal('ref'), ruleId: z.string() }),
    z.object({ op: z.literal('feel'), expression: z.string() }),
    observedSchema,
    z.object({
      op: z.literal('and'),
      get of() {
        return z.array(ruleExpressionSchema)
      },
    }),
    z.object({
      op: z.literal('or'),
      get of() {
        return z.array(ruleExpressionSchema)
      },
    }),
    z.object({
      op: z.literal('not'),
      get of() {
        return ruleExpressionSchema
      },
    }),
    z.object({
      op: z.literal('ifThen'),
      get condition() {
        return ruleExpressionSchema
      },
      get consequence() {
        return ruleExpressionSchema
      },
    }),
    z.object({
      op: z.literal('allOf'),
      scope: z.string(),
      get of() {
        return ruleExpressionSchema
      },
    }),
    z.object({
      op: z.literal('anyOf'),
      scope: z.string(),
      get of() {
        return ruleExpressionSchema
      },
    }),
  ])
  .meta({
    id: 'RuleExpression',
    description: "A rule's condition tree, as the rule definition states it.",
  })

const approvalModeSchema = z.enum(['sequential', 'parallel'])

const humanTaskTypeSchema = z.enum(['APPROVAL', 'OPERATION'])

const humanGateSchema = z
  .object({
    taskType: humanTaskTypeSchema,
    steps: z.array(
      z
        .object({ requiredRole: roleSchema, appliesWhen: ruleExpressionSchema.optional() })
        .meta({ description: "A person's step in a human gate." }),
    ),
    mode: approvalModeSchema,
    distinctActors: z.boolean(),
    evidenceRequirements: z.array(z.string()),
    expiresAfterHours: z.number(),
  })
  .meta({ id: 'HumanGate', description: 'The human gate a rule declares.' })

const judgementCheckSchema = z
  .object({
    judge: judgeNameSchema.optional(),
    question: z.discriminatedUnion('kind', [
      z.object({
        kind: z.literal('choice'),
        text: z.string(),
        options: z.record(z.string(), z.string()),
      }),
      z.object({ kind: z.literal('noul'), text: z.string() }),
      z.object({ kind: z.literal('open'), text: z.string() }),
    ]),
    passWhen: z.union([
      z.object({ choiceIn: z.array(z.string()) }),
      z.object({ probabilityAtLeast: z.union([z.number(), z.string()]) }),
      z.object({ probabilityAtMost: z.union([z.number(), z.string()]) }),
      z.object({ selectChoicesAtLeast: z.union([z.number(), z.string()]) }),
      z.object({ confidenceAtLeast: z.union([z.number(), z.string()]) }),
    ]),
    whenUncertain: z
      .object({ requiredRole: roleSchema, expiresAfterHours: z.number() })
      .optional()
      .meta({ description: 'The person who answers when the judge is uncertain.' }),
  })
  .meta({
    id: 'JudgementCheck',
    description: 'The question a judgement rule asks, and the answer that passes.',
  })

const ruleCheckSchema = z
  .object({
    appliesWhen: ruleExpressionSchema.optional(),
    applicability: z.record(z.string(), z.array(z.string())).optional(),
    expression: z.object({ passWhen: z.string(), observe: z.string().optional() }).optional(),
    humanGate: humanGateSchema.optional(),
    combiner: ruleExpressionSchema.optional(),
    mixing: z.object({ categories: z.string(), qualifications: z.string() }).optional(),
    unknownPolicy: z.enum(['block', 'escalateToHuman']),
    invalidationTriggers: z.array(z.string()),
    judgement: judgementCheckSchema.optional(),
  })
  .meta({
    id: 'RuleCheck',
    description: 'How a rule is checked, as the rule definition states it.',
  })

const humanTaskStatusSchema = z.enum([
  'OPEN',
  'APPROVED',
  'REJECTED',
  'COMPLETED',
  'EXPIRED',
  'CANCELLED',
  'SUPERSEDED',
])

export const humanTaskSchema = z
  .object({
    humanTaskId: z.string(),
    caseId: z.string(),
    ruleId: z.string(),
    scope: checkScopeSchema,
    taskType: humanTaskTypeSchema,
    requiredRole: roleSchema,
    prerequisites: z.array(z.string()),
    evidenceRequirements: z.array(z.string()),
    target: z.object({
      caseRevision: z.number(),
      entityVersions: z.record(z.string(), z.number()),
      inputFingerprint: z.string(),
    }),
    status: humanTaskStatusSchema,
    decision: z
      .object({
        outcome: z.enum(['APPROVED', 'REJECTED']),
        decidedByRole: roleSchema,
        decidedBy: z.string(),
        decidedAt: z.string(),
        comment: z.string().optional(),
      })
      .optional(),
    actionEvidence: z
      .object({
        completedByRole: roleSchema,
        completedBy: z.string(),
        completedAt: z.string(),
        fields: z.record(z.string(), z.unknown()),
        evidenceRefs: z.array(z.string()),
      })
      .optional(),
    createdAt: z.string(),
    expiresAt: z.string(),
    supersededBy: z.string().optional(),
    approvalChain: z
      .object({
        chainId: z.string(),
        mode: approvalModeSchema,
        distinctActors: z.boolean(),
        stepIndex: z.number(),
        stepCount: z.number(),
      })
      .optional(),
  })
  .meta({
    id: 'HumanTask',
    description: 'A task a person must decide or perform before a rule has its result.',
  })

const demoSceneSchema = z.object({
  label: z.string(),
  situation: z.string(),
  outcome: z.array(z.string()),
})

export const caseSummarySchema = z
  .object({
    caseId: z.string(),
    story: z.string(),
    status: z.string().meta({ description: "The domain's own case status." }),
    caseRevision: z.number(),
    waitingOn: z.array(roleSchema),
    updatedAt: z.string(),
  })
  .meta({ id: 'CaseSummary', description: 'A case in the list.' })

const investigationStatusSchema = z.enum([
  'RUNNING',
  'PROPOSED',
  'ESCALATED',
  'CONFIRMED',
  'REJECTED',
  'STALE',
])

export const investigationSchema = z
  .object({
    investigationId: z.string(),
    caseId: z.string(),
    caseRevision: z.number(),
    conversationId: z.number(),
    startedAt: z.string(),
    incident: domainOwned("The domain's own incident shape."),
    status: investigationStatusSchema,
    proposal: domainOwned("The domain's own proposal shape.").optional(),
    escalation: z.string().optional(),
    decidedBy: z.object({ id: z.string(), role: roleSchema, at: z.string() }).optional(),
  })
  .meta({
    id: 'Investigation',
    description:
      "An investigation of a case. The incident and the proposal are the domain's own shapes.",
  })

export const caseDetailSchema = caseSummarySchema
  .extend({
    caseData: domainOwned("The domain's own case data."),
    outcomes: z.array(ruleOutcomeSchema),
    tasks: z.array(humanTaskSchema),
    revisions: z.array(
      demoSceneSchema.extend({
        index: z.number(),
        changes: z.array(z.string()),
        applied: z.boolean(),
      }),
    ),
    incidents: z.array(demoSceneSchema.extend({ index: z.number() })),
    investigations: z.array(investigationSchema),
  })
  .meta({
    id: 'CaseDetail',
    description:
      'A case with its rule outcomes, human tasks and scripted actions. A scripted action is a demo scene: what happened, then how the rule core responds.',
  })

export const ruleInfoSchema = z
  .object({
    ruleId: z.string(),
    title: z.string(),
    owner: z.string(),
    scope: z.string(),
    dependsOn: z.array(z.string()),
    kind: evaluationKindSchema,
    extension: z
      .boolean()
      .meta({ description: "Selected per case by the domain's own dimensions." }),
    clause: z
      .object({ section: z.string(), paragraphs: z.array(z.string()) })
      .optional()
      .meta({ description: 'The policy text that defines the rule.' }),
    definition: ruleCheckSchema,
    parameters: z
      .record(z.string(), z.union([z.string(), z.number(), z.boolean()]).optional())
      .meta({ description: 'The policy parameters the rule reads, with their values.' }),
  })
  .meta({ id: 'RuleInfo', description: 'A rule as the console lists it.' })

export const agentStatusSchema = z
  .object({
    agentId: z.string(),
    available: z.boolean(),
    summary: z
      .object({
        agentId: z.string(),
        domain: z
          .object({ id: z.string(), version: z.string() })
          .meta({ description: 'The domain the agent belongs to.' }),
        rulePackVersion: z.string(),
        rulePacks: z.array(z.object({ policyVersion: z.string(), ruleSetVersion: z.string() })),
        evaluationKinds: z
          .array(evaluationKindSchema)
          .meta({ description: "The evaluation kinds the agent's rules use." }),
        rulesByKind: z.partialRecord(evaluationKindSchema, z.number()),
        cases: z.number(),
        openTasksByRole: z.partialRecord(roleSchema, z.number()),
      })
      .optional(),
    card: z.object({ name: z.string(), description: z.string(), url: z.string() }).optional(),
    responsibilities: z
      .array(z.string())
      .meta({ description: 'What the agent does, for its card in the console.' }),
    transport: z.enum(['native', 'a2a']),
    a2aTasks: z.number(),
  })
  .meta({ id: 'AgentStatus', description: "An agent's state, as `GET /agents` reports it." })

export const policyTextSchema = z
  .object({
    version: z.string(),
    title: z.string(),
    preamble: z.array(z.string()),
    sections: z.array(
      z.object({
        heading: z.string(),
        level: z.union([z.literal(2), z.literal(3)]),
        paragraphs: z.array(z.string()),
      }),
    ),
  })
  .meta({
    id: 'PolicyText',
    description: 'The policy document the rules were authored from, as written.',
  })

export const a2aAgentCardSchema = z
  .object({
    name: z.string(),
    description: z.string(),
    version: z.string(),
    supportedInterfaces: z.array(
      z.object({ url: z.string(), protocolBinding: z.string(), protocolVersion: z.string() }),
    ),
    capabilities: z.object({
      streaming: z.boolean().optional(),
      pushNotifications: z.boolean().optional(),
    }),
    defaultInputModes: z.array(z.string()),
    defaultOutputModes: z.array(z.string()),
    skills: z.array(
      z.object({
        id: z.string(),
        name: z.string(),
        description: z.string(),
        tags: z.array(z.string()),
      }),
    ),
  })
  .meta({
    id: 'A2aAgentCard',
    description:
      'The A2A Agent Card an agent publishes at /.well-known/agent-card.json (the parts shown).',
  })

export const timelineEntrySchema = z
  .object({
    eventId: z.string(),
    agentId: z.string(),
    eventName: z.string(),
    payload: z.record(z.string(), z.unknown()),
    createdAt: z.string(),
  })
  .meta({ id: 'TimelineEntry', description: 'One event of a case, as the agents emitted it.' })

export const entryFormSchema = z
  .object({
    samples: z.array(
      z.object({
        sampleId: z.string(),
        story: z.string(),
        entry: domainOwned("The domain's own entry shape."),
      }),
    ),
    options: domainOwned("The domain's reference choices."),
  })
  .meta({
    id: 'EntryForm',
    description:
      'The new-case form: sample entries to start from and the reference choices (domain-owned).',
  })

const proposalFormatSchema = z.enum(['text', 'chip', 'money', 'time', 'checks', 'reasoning']).meta({
  description:
    'How a proposal value is shown; `checks` lists rule results and `reasoning` is quoted.',
})

const viewChoiceSchema = z.object({
  value: z.string(),
  label: z.string(),
  group: z.string().optional(),
  note: z.string().optional(),
})

// jscpd:ignore-start
const viewEntryInputSchema = z
  .object({
    path: z.string(),
    label: z.string(),
    required: z.boolean().optional(),
    wide: z.boolean().optional(),
  })
  .and(
    z.discriminatedUnion('type', [
      z.object({
        type: z.literal('text'),
        multiline: z.boolean().optional(),
        uppercase: z.boolean().optional(),
        pattern: z.string().optional(),
        maxLength: z.number().optional(),
      }),
      z.object({
        type: z.literal('number'),
        scale: z.number().optional(),
        step: z.number().optional(),
        min: z.number().optional(),
        suffixPath: z.string().optional(),
      }),
      z.object({ type: z.literal('time') }),
      z.object({
        type: z.literal('choice'),
        choices: z.array(viewChoiceSchema),
        groupBy: z.string().optional(),
        noteLabel: z.string().optional(),
        currentFirst: z.boolean().optional(),
      }),
      z.object({ type: z.literal('tags'), choices: z.array(viewChoiceSchema) }),
      z.object({
        type: z.literal('range'),
        toPath: z.string(),
        scale: z.number().optional(),
        step: z.number().optional(),
      }),
    ]),
  )
  .meta({
    id: 'ViewEntryInput',
    description:
      "An input of the entry form; the shapes mirror the domain contract's `EntryInput`.",
  })

export const viewEntryFormSchema = z
  .object({
    options: domainOwned("The domain's reference choices.").optional(),
    sections: z.array(
      z.object({
        title: z.string(),
        hint: z.string().optional(),
        fields: z.array(viewEntryInputSchema).optional(),
        repeat: z
          .object({
            path: z.string(),
            idPath: z.string(),
            headline: z.object({ fromPath: z.string(), toPath: z.string() }).optional(),
            fields: z.array(viewEntryInputSchema),
          })
          .optional(),
        list: z
          .object({
            path: z.string(),
            titlePath: z.string(),
            titleLabels: z.record(z.string(), z.string()).optional(),
            tagPath: z.string(),
            textPath: z.string(),
            empty: z.string(),
          })
          .optional(),
      }),
    ),
    summary: z.array(
      z.object({
        label: z.string(),
        path: z.string(),
        format: z.enum(['text', 'time', 'money', 'count', 'route']).optional(),
        currencyPath: z.string().optional(),
        unit: z.string().optional(),
        total: z.object({ path: z.string(), scale: z.number(), unit: z.string() }).optional(),
        fromPath: z.string().optional(),
        toPath: z.string().optional(),
      }),
    ),
    sampleTags: z
      .array(
        z.object({
          path: z.string(),
          labels: z.record(z.string(), z.string()).optional(),
          minCount: z.number().optional(),
          unit: z.string().optional(),
        }),
      )
      .optional(),
  })
  .meta({ id: 'ViewEntryForm' })
// jscpd:ignore-end

export const domainViewSchema = z
  .object({
    domainId: z.string(),
    coordinatorId: z
      .string()
      .meta({ description: 'The agent that keeps the case record and owns the completion gate.' }),
    agentIds: z.array(z.string()).meta({
      description: "The domain's agents in declaration order; the console colours them by place.",
    }),
    caseName: z.object({ singular: z.string(), plural: z.string() }),
    fieldLabels: z.record(z.string(), z.string()),
    summaryFields: z.array(z.string()),
    statusLabels: z.record(z.string(), z.string()),
    roleLabels: z.record(roleSchema, z.string()),
    entryForm: viewEntryFormSchema.optional(),
    caseFacts: z.array(
      z.object({ label: z.string(), path: z.string(), unit: z.string().optional() }),
    ),
    completion: z
      .object({ role: roleSchema, label: z.string(), nextStep: z.string(), doneLabel: z.string() })
      .optional()
      .meta({
        description: 'The completion: the role that confirms it and the words of its action.',
      }),
    investigation: z
      .object({
        deciderRole: roleSchema,
        agentLabel: z.string(),
        lead: z.string(),
        confirmLabel: z.string(),
        nextStep: z.string(),
        proposalFields: z.array(
          z.object({
            path: z.string(),
            label: z.string(),
            format: proposalFormatSchema.optional(),
          }),
        ),
        statusLabels: z.partialRecord(investigationStatusSchema, z.string()),
      })
      .optional()
      .meta({
        description: 'The investigation: who decides it and how its incident and proposal read.',
      }),
    scopes: z.record(
      z.string(),
      z.object({ rule: z.string(), name: z.string(), idPath: z.string() }),
    ),
    changeLabels: z.record(z.string(), z.string()),
    refusalTexts: z.record(z.string(), z.string()),
    eventTexts: z.record(
      z.string(),
      z.object({
        short: z.string(),
        narration: z.string().optional(),
        label: z.string().optional(),
        toast: z.string().optional(),
      }),
    ),
    checkNotes: z.record(z.string(), z.string()),
    operators: z.object({ byRole: z.record(roleSchema, z.string()), initialRole: roleSchema }),
    evidenceLabels: z.record(z.string(), z.string()),
    serviceControlRoles: z
      .array(roleSchema)
      .meta({ description: 'The roles that may use the demo service controls.' }),
  })
  .meta({
    id: 'DomainView',
    description: 'What the console renders of a domain: the words and the form, never code.',
  })

export const newEntrySchema = z
  .object({ sampleId: z.string(), entry: domainOwned("The domain's own entry shape.") })
  .meta({ id: 'NewEntry', description: 'The body of `POST /cases`.' })

export const taskDecisionSchema = z
  .discriminatedUnion('type', [
    z.object({ type: z.enum(['approve', 'reject']), comment: z.string().optional() }),
    z.object({
      type: z.literal('complete'),
      fields: z.record(z.string(), z.string()),
      evidenceRefs: z.array(z.string()),
    }),
  ])
  .meta({ id: 'TaskDecision', description: 'The body of `POST /tasks/:taskId/decision`.' })

export const taskDecisionAcceptedSchema = z
  .looseObject({ ok: z.literal(true) })
  .meta({ id: 'TaskDecisionAccepted', description: 'A task decision the agent accepted.' })

export const investigationDecisionSchema = z.object({ type: z.enum(['confirm', 'reject']) }).meta({
  id: 'InvestigationDecision',
  description: 'The body of `POST /investigations/:investigationId/decision`.',
})

export const errorBodySchema = z
  .object({
    ok: z.literal(false).optional(),
    reason: z.string().optional(),
    message: z.string().optional(),
    error: z.string().optional(),
    issues: z.array(z.unknown()).optional(),
  })
  .meta({
    id: 'ErrorBody',
    description:
      'The body of every non-2xx response: `reason` is a stable code, `message` is for people.',
  })
