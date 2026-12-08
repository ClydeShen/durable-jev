import { createModels } from '@earendil-works/pi-ai'
import {
  type FauxResponseStep,
  fauxAssistantMessage,
  fauxProvider,
  fauxText,
  fauxToolCall,
} from '@earendil-works/pi-ai/providers/faux'
import { describe, expect, it } from 'vitest'
import { JudgeError, type OpenQuestion } from './judge.js'
import { LlmJudge } from './llm-judge.js'

const question: OpenQuestion = {
  kind: 'open',
  questionId: 'Q.consistent',
  promptVersion: 'v1',
  text: 'Is the declared origin consistent with the certificate?',
}
const state = { declaration: 'Origin: NL', certificate: 'Issued in NL' }

function judgeFor(...responses: FauxResponseStep[]) {
  const faux = fauxProvider({ provider: 'scripted-llm', models: [{ id: 'open' }] })
  const models = createModels()
  models.setProvider(faux.provider)
  faux.setResponses(responses)
  return new LlmJudge({
    subject: 'trade documents',
    models,
    provider: 'scripted-llm',
    model: 'open',
  })
}

const answering = (args: Parameters<typeof fauxToolCall>[1]) =>
  fauxAssistantMessage(fauxToolCall('submit_judgement', args), { stopReason: 'toolUse' })

const valid: Parameters<typeof fauxToolCall>[1] = {
  status: 'PASS',
  rationale: 'Both documents name NL.',
  citations: [{ evidence: 'declaration', quote: 'Origin: NL' }, { evidence: 'certificate' }],
  confidence: 0.9,
}

describe('LlmJudge', () => {
  it('parses a valid judgement with its citations', async () => {
    const answer = await judgeFor(answering(valid)).ask(question, state)
    expect(answer.provider).toBe('llm')
    expect(answer.judgement).toEqual({ kind: 'open', ...valid })
  })

  it('fails without a tool call', async () => {
    const judge = judgeFor(fauxAssistantMessage(fauxText('Looks fine.'), { stopReason: 'stop' }))
    await expect(judge.ask(question, state)).rejects.toBeInstanceOf(JudgeError)
  })

  it('fails on an error stop', async () => {
    const judge = judgeFor(fauxAssistantMessage('', { stopReason: 'error', errorMessage: 'down' }))
    await expect(judge.ask(question, state)).rejects.toBeInstanceOf(JudgeError)
  })

  it.each([
    ['an invalid status', { ...valid, status: 'MAYBE' }],
    ['a confidence above 1', { ...valid, confidence: 1.5 }],
    ['an empty rationale', { ...valid, rationale: '' }],
    ['a citation outside the state', { ...valid, citations: [{ evidence: 'invented' }] }],
    ['an extra property', { ...valid, extra: true }],
  ])('fails on %s', async (_name, args) => {
    await expect(judgeFor(answering(args)).ask(question, state)).rejects.toBeInstanceOf(JudgeError)
  })

  it('fails on a question that is not open', async () => {
    const judge = judgeFor(answering(valid))
    await expect(
      judge.ask({ kind: 'noul', questionId: 'Q', promptVersion: 'v1', text: 't' }, state),
    ).rejects.toBeInstanceOf(JudgeError)
  })

  it('refuses construction outside live mode without injected models', () => {
    expect(() => new LlmJudge({ subject: 'trade documents' })).toThrow(/MODEL_MODE=live/)
  })

  it('puts the subject in the system prompt and no logistics wording', async () => {
    let prompt = ''
    const judge = judgeFor((context) => {
      prompt = JSON.stringify(context.messages.filter((message) => message.role === 'system'))
      return answering(valid)
    })
    await judge.ask(question, state)
    expect(prompt).toContain('trade documents')
    expect(prompt.toLowerCase()).not.toContain('logistics')
  })
})
