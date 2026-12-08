import { createModels } from '@earendil-works/pi-ai'
import {
  fauxAssistantMessage,
  fauxProvider,
  fauxText,
  fauxToolCall,
} from '@earendil-works/pi-ai/providers/faux'
import { describe, expect, it } from 'vitest'
import { documentMatchQuestion, inspectionState, packagingRiskQuestion } from './fixtures.js'
import { JudgeError } from './judge.js'
import { StructuredOutputJudge } from './structured-output-judge.js'

function scriptedJudge(...responses: Parameters<typeof fauxAssistantMessage>[0][]) {
  const faux = fauxProvider({ provider: 'scripted-llm', models: [{ id: 'structured' }] })
  const models = createModels()
  models.setProvider(faux.provider)
  faux.setResponses(
    responses.map((content) => fauxAssistantMessage(content, { stopReason: 'toolUse' })),
  )
  return new StructuredOutputJudge({
    subject: 'inspection notes',
    models,
    provider: 'scripted-llm',
    model: 'structured',
  })
}

describe('StructuredOutputJudge', () => {
  it('reads a choice from the answer tool call', async () => {
    const judge = scriptedJudge(fauxToolCall('submit_answer', { choice: 'damaged_packaging' }))
    const answer = await judge.ask(packagingRiskQuestion, inspectionState)
    expect(answer.provider).toBe('structured-output')
    expect(answer.judgement).toEqual({ kind: 'choice', choice: 'damaged_packaging' })
  })

  it('reads a noul probability from the answer tool call', async () => {
    const judge = scriptedJudge(fauxToolCall('submit_answer', { probability: 0.1 }))
    const answer = await judge.ask(documentMatchQuestion, inspectionState)
    expect(answer.judgement).toEqual({ kind: 'noul', probability: 0.1 })
  })

  it('rejects labels outside the question', async () => {
    const judge = scriptedJudge(fauxToolCall('submit_answer', { choice: 'probably_fine' }))
    await expect(judge.ask(packagingRiskQuestion, inspectionState)).rejects.toBeInstanceOf(
      JudgeError,
    )
  })

  it('rejects a reply without the answer tool call', async () => {
    const judge = scriptedJudge(fauxText('It looks damaged.'))
    await expect(judge.ask(packagingRiskQuestion, inspectionState)).rejects.toBeInstanceOf(
      JudgeError,
    )
  })

  it('puts the subject in the system prompt and no logistics wording', async () => {
    let prompt = ''
    const faux = fauxProvider({ provider: 'scripted-llm', models: [{ id: 'structured' }] })
    const models = createModels()
    models.setProvider(faux.provider)
    faux.setResponses([
      (context) => {
        prompt = JSON.stringify(context.messages.filter((message) => message.role === 'system'))
        return fauxAssistantMessage(fauxToolCall('submit_answer', { probability: 0.1 }), {
          stopReason: 'toolUse',
        })
      },
    ])
    const judge = new StructuredOutputJudge({
      subject: 'inspection notes',
      models,
      provider: 'scripted-llm',
      model: 'structured',
    })
    await judge.ask(documentMatchQuestion, inspectionState)
    expect(prompt).toContain('inspection notes')
    expect(prompt.toLowerCase()).not.toContain('logistics')
  })

  it('refuses an open question', async () => {
    const judge = scriptedJudge(fauxText('x'))
    await expect(
      judge.ask({ kind: 'open', questionId: 'q', promptVersion: 'v1', text: 't' }, {}),
    ).rejects.toBeInstanceOf(JudgeError)
  })
})
