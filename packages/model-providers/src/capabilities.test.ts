import { declaredJudges } from '@durable-jev/contracts'
import { createModels } from '@earendil-works/pi-ai'
import { fauxProvider } from '@earendil-works/pi-ai/providers/faux'
import { describe, expect, it } from 'vitest'
import { JevJudge } from './jev-judge.js'
import { LlmJudge } from './llm-judge.js'
import { ScriptedJudge } from './scripted-judge.js'
import { StructuredOutputJudge } from './structured-output-judge.js'

describe('judge capabilities', () => {
  const models = createModels()
  models.setProvider(fauxProvider({ provider: 'p', models: [{ id: 'm' }] }).provider)
  const fetch = (async () => new Response()) as unknown as typeof globalThis.fetch

  it.each([
    ['jev', new JevJudge({ apiKey: 'offline-test', fetch })],
    ['scripted', new ScriptedJudge([])],
    ['llm', new LlmJudge({ subject: 's', models })],
  ] as const)('%s matches its declaration', (name, judge) => {
    expect(judge.capabilities).toEqual(declaredJudges[name])
  })

  it('structured output answers choice and noul without extras', () => {
    expect(new StructuredOutputJudge({ subject: 's', models }).capabilities).toEqual({
      questionKinds: ['choice', 'noul'],
      probabilities: false,
      rationale: false,
      citations: false,
    })
  })
})
