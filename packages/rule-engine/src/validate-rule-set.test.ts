import { describe, expect, it } from 'vitest'
import { allOf, and, ref } from './expression.js'
import type { LookupTableEntry, RuleDefinition, RuleSet } from './rule-definition.js'
import { type ValidationEnvironment, validateRuleSet } from './validate-rule-set.js'

function rule(ruleId: string, overrides: Partial<RuleDefinition> = {}): RuleDefinition {
  return {
    ruleId,
    version: '1',
    title: ruleId,
    owner: 'cargo-assurance',
    scope: 'cargoItem',
    dependsOn: [],
    evaluation: { kind: 'code', ref: ruleId },
    unknownPolicy: 'block',
    inputPaths: [],
    parameters: [],
    invalidationTriggers: ['cargo'],
    ...overrides,
  }
}

const completeLookupTable: LookupTableEntry[] = [
  { categories: ['general', 'general'], outcome: 'allowed' },
  { categories: ['general', 'coldChain'], outcome: 'allowed' },
  { categories: ['controlled', 'general'], outcome: 'forbidden' },
  { categories: ['coldChain', 'coldChain'], outcome: 'allowed' },
  {
    categories: ['controlled', 'coldChain'],
    outcome: 'requiresQualification',
    qualification: 'CTRL-COLD',
  },
  { categories: ['controlled', 'controlled'], outcome: 'allowed' },
]

const baseRules: RuleDefinition[] = [
  rule('R01', { scope: 'order', owner: 'order-coordination' }),
  rule('R02', {
    dependsOn: ['R01'],
    parameters: ['maxItemWeightGrams'],
    evaluation: { kind: 'expression', ref: 'R02' },
    expression: { passWhen: 'item.weightGrams <= params.maxItemWeightGrams' },
  }),
  rule('R03', {
    dependsOn: ['R01'],
    evaluation: { kind: 'judgement', ref: 'R03' },
    judgement: {
      promptVersion: 'v1',
      question: { kind: 'noul', text: 'The description matches the declared category' },
      state: { description: 'item.description' },
      passWhen: { probabilityAtLeast: 0.8 },
    },
  }),
  rule('R13', {
    dependsOn: ['R03'],
    evaluation: { kind: 'humanGate', ref: 'R13' },
    humanGate: {
      taskType: 'APPROVAL',
      steps: [{ requiredRole: 'complianceReviewer' }, { requiredRole: 'qualityReviewer' }],
      mode: 'sequential',
      distinctActors: true,
      evidenceRequirements: [],
      expiresAfterHours: 12,
    },
  }),
  rule('R37', {
    scope: 'order',
    owner: 'order-coordination',
    dependsOn: ['R02', 'R13'],
    evaluation: { kind: 'combinator', ref: 'R37' },
    combiner: allOf('cargoItem', and(ref('R02'), ref('R13'))),
  }),
  rule('CUST-C07-001', {
    scope: 'order',
    owner: 'commercial-control',
    evaluation: { kind: 'expression', ref: 'CUST-C07-001' },
    expression: { passWhen: 'order.handover = "dock"' },
    applicability: { customers: ['CUS-7'] },
  }),
]

const ruleSet: RuleSet = {
  ruleSetVersion: 'v1',
  rootScope: 'order',
  rules: baseRules,
  lookupTable: completeLookupTable,
}

const environment: ValidationEnvironment = {
  constraints: {
    applicabilityDimensions: ['destinations', 'commodityGroups', 'customers'],
    lookupTableCategories: ['general', 'coldChain', 'controlled'],
    requiresApplicability: (ruleId) => !/^R\d{2}$/.test(ruleId),
  },
  policyParameters: new Set(['maxItemWeightGrams']),
  evaluatorRefs: new Set(['R01']),
}

function withRules(...rules: RuleDefinition[]): RuleSet {
  const replaced = new Map(rules.map((replacement) => [replacement.ruleId, replacement]))
  const kept = baseRules.map((existing) => replaced.get(existing.ruleId) ?? existing)
  const added = rules.filter(
    (candidate) => !baseRules.some((existing) => existing.ruleId === candidate.ruleId),
  )
  return { ...ruleSet, rules: [...kept, ...added] }
}

const codesOf = (document: unknown) =>
  validateRuleSet(document, environment).issues.map((issue) => issue.code)

describe('validateRuleSet', () => {
  it('keeps new applicability dimensions and validates the domain vocabulary explicitly', () => {
    const document = withRules(
      rule('R01', { scope: 'order', applicability: { riskLevels: ['high'] } }),
    )
    const generic = validateRuleSet(document, {
      policyParameters: environment.policyParameters,
      evaluatorRefs: environment.evaluatorRefs,
    })
    expect(generic.valid).toBe(true)
    expect(generic.ruleSet?.rules[0]?.applicability).toEqual({ riskLevels: ['high'] })
    expect(codesOf(document)).toEqual(['UNKNOWN_APPLICABILITY'])
  })

  it('names the valid values of an unknown name', () => {
    const constraints = {
      agents: ['order-coordination'],
      scopes: ['order'],
      roles: ['dispatcher'],
      invalidationTriggers: ['cargo'],
    }
    const document = withRules(
      rule('R01', {
        scope: 'order',
        owner: 'nobody',
        parameters: ['missing'],
        invalidationTriggers: ['weather'],
        evaluation: { kind: 'code', ref: 'R99' },
      }),
    )
    const { issues } = validateRuleSet(document, { ...environment, constraints })
    const valuesOf = (code: string, text: string) =>
      issues.find((issue) => issue.code === code && issue.message.includes(text))?.validValues
    expect(valuesOf('DOMAIN', 'unknown owner')).toEqual(['order-coordination'])
    expect(valuesOf('DOMAIN', 'unknown invalidation')).toEqual(['cargo'])
    expect(valuesOf('UNKNOWN_EVALUATOR', 'R99')).toEqual(['R01'])
    expect(valuesOf('MISSING_PARAMETER', 'missing')).toEqual(['maxItemWeightGrams'])
  })

  it('does not infer domain selection requirements from a rule identifier', () => {
    const document = {
      ...ruleSet,
      rules: [rule('POLICY-1', { scope: 'order', evaluation: { kind: 'code', ref: 'R01' } })],
      lookupTable: [],
    }
    const generic = validateRuleSet(document, {
      policyParameters: new Set(),
      evaluatorRefs: new Set(['R01']),
    })
    expect(generic.valid).toBe(true)
  })

  it('checks compatibility tables against the supplied categories rather than cargo categories', () => {
    const document = {
      ...ruleSet,
      rules: [baseRules[0]],
      lookupTable: [{ categories: ['standard', 'standard'], outcome: 'allowed' }],
    }
    const generic = validateRuleSet(document, {
      ...environment,
      constraints: { lookupTableCategories: ['standard'] },
    })
    expect(generic.valid).toBe(true)
    expect(validateRuleSet(document, environment).issues.map((issue) => issue.code)).toContain(
      'LOOKUP_TABLE_CATEGORY',
    )
  })

  it('accepts a consistent rule set', () => {
    const validation = validateRuleSet(ruleSet, environment)
    expect(validation.issues).toEqual([])
    expect(validation.valid).toBe(true)
  })

  it('rejects dependency cycles (F16)', () => {
    const validation = validateRuleSet(
      withRules(rule('R01', { scope: 'order', dependsOn: ['R37'] })),
      environment,
    )
    expect(validation.valid).toBe(false)
    expect(
      validation.issues.filter((issue) => issue.code === 'CYCLE').map((issue) => issue.ruleId),
    ).toEqual(expect.arrayContaining(['R01', 'R37']))
  })

  it('rejects missing and undeclared dependencies (F16)', () => {
    expect(
      codesOf(withRules(rule('R02', { dependsOn: ['R99'], parameters: ['maxItemWeightGrams'] }))),
    ).toContain('MISSING_REFERENCE')
    const undeclared = rule('R37', {
      scope: 'order',
      dependsOn: ['R02'],
      evaluation: { kind: 'combinator', ref: 'R37' },
      combiner: allOf('cargoItem', and(ref('R02'), ref('R13'))),
    })
    expect(codesOf(withRules(undeclared))).toEqual(['UNDECLARED_DEPENDENCY'])
  })

  it('rejects reading item-scoped results from the order without a collection', () => {
    const direct = rule('R37', {
      scope: 'order',
      dependsOn: ['R02'],
      evaluation: { kind: 'combinator', ref: 'R37' },
      combiner: ref('R02'),
    })
    expect(codesOf(withRules(direct))).toEqual(['SCOPE_MISMATCH'])
  })

  it('requires every policy parameter to exist', () => {
    expect(
      codesOf(withRules(rule('R01', { scope: 'order', parameters: ['maxItemWeightKg'] }))),
    ).toEqual(['MISSING_PARAMETER'])
  })

  it('requires evaluators to match their kind and be registered', () => {
    expect(
      codesOf(
        withRules(
          rule('R13', { dependsOn: ['R03'], evaluation: { kind: 'humanGate', ref: 'R13' } }),
        ),
      ),
    ).toEqual(['EVALUATION_SHAPE'])
    expect(
      codesOf(
        withRules(rule('R01', { scope: 'order', evaluation: { kind: 'code', ref: 'R01-v2' } })),
      ),
    ).toEqual(['UNKNOWN_EVALUATOR'])
  })

  it('checks FEEL syntax and the parameters an expression reads', () => {
    const broken = rule('R02', {
      dependsOn: ['R01'],
      parameters: ['maxItemWeightGrams'],
      evaluation: { kind: 'expression', ref: 'R02' },
      expression: { passWhen: 'item.weightGrams <= ' },
    })
    expect(codesOf(withRules(broken))).toEqual(['EXPRESSION_SYNTAX'])
    const undeclared = rule('R02', {
      dependsOn: ['R01'],
      evaluation: { kind: 'expression', ref: 'R02' },
      expression: { passWhen: 'item.weightGrams <= params.maxItemWeightGrams' },
    })
    expect(codesOf(withRules(undeclared))).toEqual(['UNDECLARED_PARAMETER'])
  })

  it('requires judgement pass labels to be options of the question', () => {
    const mislabelled = rule('R03', {
      dependsOn: ['R01'],
      evaluation: { kind: 'judgement', ref: 'R03' },
      judgement: {
        promptVersion: 'v1',
        question: {
          kind: 'choice',
          text: 'Risk signal?',
          options: { no_risk: 'None', damaged: 'Damage' },
        },
        state: { note: 'item.inspectionNote' },
        passWhen: { choiceIn: ['none'] },
      },
    })
    expect(codesOf(withRules(mislabelled))).toEqual(['EVALUATION_SHAPE'])
  })

  describe('open judgement questions', () => {
    type Judgement = NonNullable<RuleDefinition['judgement']>
    const open = (overrides: Partial<Judgement> = {}, omit: (keyof Judgement)[] = []) => {
      const judgement: Judgement = {
        promptVersion: 'v1',
        judge: 'llm',
        question: { kind: 'open', text: 'Is the claim covered?' },
        state: { claim: 'item.description' },
        passWhen: { confidenceAtLeast: 'minConfidence' },
        whenUncertain: { requiredRole: 'complianceReviewer', expiresAfterHours: 24 },
        ...overrides,
      }
      for (const key of omit) delete judgement[key]
      return rule('R03', {
        dependsOn: ['R01'],
        parameters: ['minConfidence'],
        evaluation: { kind: 'judgement', ref: 'R03' },
        judgement,
      })
    }
    const openEnvironment = {
      policyParameters: new Set(['maxItemWeightGrams', 'minConfidence']),
    }
    const issuesOf = (candidate: RuleDefinition) =>
      validateRuleSet(withRules(candidate), openEnvironment).issues.map(
        (issue) => `${issue.code}: ${issue.message}`,
      )

    it('accepts a complete open rule', () => {
      expect(issuesOf(open())).toEqual([])
    })

    it('leaves rules without a judge unaffected', () => {
      expect(issuesOf(open({}, ['judge']))).toEqual([])
    })

    it('requires confidenceAtLeast and whenUncertain on an open question', () => {
      expect(issuesOf(open({ passWhen: { confidenceAtLeast: 0.7 } }, ['whenUncertain']))).toEqual([
        'EVALUATION_SHAPE: an open question needs whenUncertain',
      ])
      expect(issuesOf(open({ passWhen: { probabilityAtLeast: 0.7 } }))).toEqual([
        'EVALUATION_SHAPE: an open question needs passWhen.confidenceAtLeast',
      ])
    })

    it('allows confidenceAtLeast and whenUncertain only with an open question', () => {
      const noul = { kind: 'noul', text: 'Matches?' } as const
      expect(
        issuesOf(
          open({ judge: 'jev', question: noul, passWhen: { confidenceAtLeast: 0.7 } }, [
            'whenUncertain',
          ]),
        ),
      ).toEqual([
        'EVALUATION_SHAPE: passWhen.confidenceAtLeast is only for open questions, not noul',
      ])
      expect(
        issuesOf(open({ judge: 'jev', question: noul, passWhen: { probabilityAtLeast: 0.7 } })),
      ).toEqual(['EVALUATION_SHAPE: whenUncertain is only for open questions, not noul'])
    })

    it('refuses a judge that cannot answer the question kind', () => {
      const issues = validateRuleSet(withRules(open({ judge: 'jev' })), openEnvironment).issues
      expect(issues).toEqual([
        expect.objectContaining({
          code: 'EVALUATION_SHAPE',
          ruleId: 'R03',
          message: 'judge jev does not answer open questions',
          validValues: ['scripted', 'llm'],
        }),
      ])
      expect(
        issuesOf(
          open(
            {
              judge: 'llm',
              question: { kind: 'noul', text: 'Matches?' },
              passWhen: { probabilityAtLeast: 0.7 },
            },
            ['whenUncertain'],
          ),
        ),
      ).toEqual(['EVALUATION_SHAPE: judge llm does not answer noul questions'])
    })

    it('checks the confidence parameter like the other thresholds', () => {
      const undeclared = open({ passWhen: { confidenceAtLeast: 'otherConfidence' } })
      expect(issuesOf(undeclared)).toEqual([
        'UNDECLARED_PARAMETER: passWhen reads otherConfidence which is not in parameters',
      ])
      expect(
        validateRuleSet(withRules(open({ passWhen: { confidenceAtLeast: 'minConfidence' } })), {
          policyParameters: new Set(['maxItemWeightGrams']),
        }).issues.map((issue) => `${issue.code} ${issue.message}`),
      ).toEqual(['MISSING_PARAMETER policy parameter minConfidence is not defined'])
    })

    it('limits the whenUncertain role to the domain roles', () => {
      const issues = validateRuleSet(withRules(open()), {
        ...openEnvironment,
        constraints: { roles: ['dispatcher'] },
      }).issues.filter((issue) => issue.ruleId === 'R03')
      expect(issues).toEqual([
        expect.objectContaining({ code: 'DOMAIN', message: 'unknown role: complianceReviewer' }),
      ])
    })
  })

  it('requires extension rules to declare applicability', () => {
    const unselectable = rule('CUST-C07-001', {
      scope: 'order',
      evaluation: { kind: 'expression', ref: 'CUST-C07-001' },
      expression: { passWhen: 'order.handover = "dock"' },
    })
    expect(codesOf(withRules(unselectable))).toEqual(['MISSING_APPLICABILITY'])
  })

  it('limits approval chains to three roles', () => {
    const fourSteps = rule('R13', {
      dependsOn: ['R03'],
      evaluation: { kind: 'humanGate', ref: 'R13' },
      humanGate: {
        taskType: 'APPROVAL',
        steps: [
          { requiredRole: 'complianceReviewer' },
          { requiredRole: 'qualityReviewer' },
          { requiredRole: 'commercialManager' },
          { requiredRole: 'dispatcher' },
        ],
        mode: 'sequential',
        distinctActors: true,
        evidenceRequirements: [],
        expiresAfterHours: 12,
      },
    })
    expect(codesOf(withRules(fourSteps))).toEqual(['SCHEMA'])
  })

  it('rejects a contradictory or incomplete lookup table', () => {
    const contradictory = [
      ...completeLookupTable,
      { categories: ['general', 'controlled'], outcome: 'allowed' } as LookupTableEntry,
    ]
    expect(codesOf({ ...ruleSet, lookupTable: contradictory })).toEqual(['LOOKUP_TABLE_CONFLICT'])
    expect(codesOf({ ...ruleSet, lookupTable: completeLookupTable.slice(1) })).toEqual([
      'LOOKUP_TABLE_INCOMPLETE',
    ])
    const unqualified = completeLookupTable.map((entry) =>
      entry.outcome === 'requiresQualification'
        ? { categories: entry.categories, outcome: entry.outcome }
        : entry,
    )
    expect(codesOf({ ...ruleSet, lookupTable: unqualified })).toEqual([
      'LOOKUP_TABLE_QUALIFICATION',
    ])
  })
})
