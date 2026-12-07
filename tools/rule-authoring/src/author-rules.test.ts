import type { RuleDefinition, RuleSet } from '@durable-jev/rule-engine'
import { createModels } from '@earendil-works/pi-ai'
import {
  fauxAssistantMessage,
  fauxProvider,
  fauxToolCall,
} from '@earendil-works/pi-ai/providers/faux'
import { describe, expect, it, vi } from 'vitest'
import { type AuthoringModel, authorRules } from './author-rules.js'
import { selectPolicy } from './policy-sections.js'

const existing: RuleDefinition = {
  ruleId: 'R01',
  version: '1',
  title: 'Order complete',
  owner: 'order-coordination',
  scope: 'order',
  dependsOn: [],
  evaluation: { kind: 'expression', ref: 'R01' },
  expression: { passWhen: 'count(cargoItems) > 0' },
  unknownPolicy: 'block',
  inputPaths: [],
  parameters: [],
  invalidationTriggers: ['cargo'],
}

const weightRule = (passWhen: string): RuleDefinition => ({
  ...existing,
  ruleId: 'R02',
  title: 'Weight within limit',
  scope: 'cargoItem',
  dependsOn: ['R01'],
  evaluation: { kind: 'expression', ref: 'R02' },
  expression: { passWhen },
  parameters: ['maxItemWeightGrams'],
})

const ruleSet: RuleSet = {
  ruleSetVersion: 'test',
  rootScope: 'order',
  rules: [existing],
  mixingMatrix: [],
}

function scripted(...attempts: RuleDefinition[][]): AuthoringModel {
  const faux = fauxProvider({ provider: 'scripted-authoring', models: [{ id: 'recorded' }] })
  faux.setResponses(
    attempts.map((rules) =>
      fauxAssistantMessage(
        fauxToolCall('submit_rules', { rules: JSON.parse(JSON.stringify(rules)) }),
        {
          stopReason: 'toolUse',
        },
      ),
    ),
  )
  const models = createModels()
  models.setProvider(faux.provider)
  return { models, provider: 'scripted-authoring', modelId: 'recorded' }
}

const request = {
  section: {
    title: 'Part X. Weights',
    text: '**R02 Weight within limit.** (cargo item) Each item weighs at most maxItemWeightGrams.',
  },
  ruleSet,
  parameters: { maxItemWeightGrams: 500_000 },
  factsCatalog: 'item.weightGrams is the weight of the line',
  codeEvaluatorRefs: new Set<string>(),
}

describe('authorRules', () => {
  it('selects a single clause without losing its rule heading', () => {
    const text = '## Part X. Weights\n\n**R01 Complete.** Required.\n\n**R02 Weight.** Limited.'
    expect(selectPolicy(text, 'R02').text).toBe('**R02 Weight.** Limited.')
    expect(selectPolicy(text, 'Part X').text).toContain('**R01 Complete.**')
    expect(() => selectPolicy(text, 'R03')).toThrow()
  })

  it('rejects extra rules outside the selected policy', async () => {
    const result = await authorRules(request, scripted([weightRule('true'), existing]), 1)
    expect(result.accepted).toBe(false)
    expect(result.attempts[0]?.issues).toContain('out-of-scope rule R01')
    expect(result.attempts[0]?.submittedRules).toHaveLength(2)
  })

  it('requires a new version for changed definitions, but accepts unchanged rules', async () => {
    const prior = weightRule('item.weightGrams <= params.maxItemWeightGrams')
    const input = { ...request, ruleSet: { ...ruleSet, rules: [existing, prior] } }
    expect((await authorRules(input, scripted([prior]), 1)).accepted).toBe(true)
    const changed = { ...prior, title: 'Updated weight limit' }
    const result = await authorRules(input, scripted([changed], [{ ...changed, version: '2' }]))
    expect(result.accepted).toBe(true)
    expect(result.attempts[0]?.issues).toContain('changed rule R02 needs a new version')
  })

  it('accepts a recording in the materials format and returns contract-shaped rules', async () => {
    const { evaluation, ...rest } = weightRule('item.weightGrams <= params.maxItemWeightGrams')
    const recorded = { ...rest, evaluator: evaluation } as unknown as RuleDefinition
    const result = await authorRules(request, scripted([recorded]), 1)
    expect(result.accepted).toBe(true)
    expect(result.rules[0]?.evaluation).toEqual({ kind: 'expression', ref: 'R02' })
  })

  it('retains request failures with unknown token usage instead of inventing zero cost', async () => {
    const model = scripted([])
    const complete = vi.spyOn(model.models, 'complete').mockRejectedValueOnce(new Error('offline'))
    const result = await authorRules(request, model)
    expect(result.accepted).toBe(false)
    expect(result.attempts).toHaveLength(1)
    expect(result.attempts[0]).toMatchObject({
      error: 'Error: offline',
      inputTokens: null,
      outputTokens: null,
    })
    complete.mockRestore()
  })

  it('applies the domain vocabulary when reviewing a generated proposal', async () => {
    const proposal = {
      ...weightRule('item.weightGrams <= params.maxItemWeightGrams'),
      applicability: { riskLevels: ['high'] },
    }
    const result = await authorRules(
      { ...request, constraints: { applicabilityDimensions: ['customers'] } },
      scripted([proposal]),
      1,
    )
    expect(result.accepted).toBe(false)
    expect(result.attempts[0]?.issues.join()).toContain('UNKNOWN_APPLICABILITY')
  })

  it('sends validation issues back to the model until the rules are valid', async () => {
    const result = await authorRules(
      request,
      scripted(
        [weightRule('item.weightGrams <= params.maxWeightGrams')],
        [weightRule('item.weightGrams <= params.maxItemWeightGrams')],
      ),
    )
    expect(result.accepted).toBe(true)
    expect(result.attempts).toHaveLength(2)
    expect(result.attempts[0]?.issues.join()).toContain('UNDECLARED_PARAMETER')
    expect(result.rules.map((rule) => rule.ruleId)).toEqual(['R02'])
  })

  it('rejects the proposal when the model never gets it right', async () => {
    const wrong = weightRule('item.weightGrams <= ')
    const result = await authorRules(request, scripted([wrong], [wrong], [wrong]))
    expect(result.accepted).toBe(false)
    expect(result.attempts.every((attempt) => attempt.issues.length > 0)).toBe(true)
  })
})
