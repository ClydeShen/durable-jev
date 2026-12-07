export type JudgeId = 'jev' | 'structured-output' | 'scripted'

interface QuestionIdentity {
  questionId: string
  promptVersion: string
  text: string
}

export interface ChoiceQuestion extends QuestionIdentity {
  kind: 'choice'
  options: Record<string, string>
}

export interface NoulQuestion extends QuestionIdentity {
  kind: 'noul'
}

export type JudgeQuestion = ChoiceQuestion | NoulQuestion

type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue }

export type JudgeState = { [key: string]: JsonValue }

interface ChoiceJudgement {
  kind: 'choice'
  choice: string
  probabilities?: Record<string, number>
  confidence?: number
}

interface NoulJudgement {
  kind: 'noul'
  probability: number
}

export type Judgement = ChoiceJudgement | NoulJudgement

interface TokenUsage {
  inputTokens: number | null
  outputTokens: number | null
}

export interface JudgeAnswer {
  questionId: string
  promptVersion: string
  provider: JudgeId
  modelId: string
  inputHash: string
  judgement: Judgement
  raw: unknown
  usage: TokenUsage | 'unknown'
  durationMs: number
}

export interface Judge {
  readonly provider: JudgeId
  ask(question: JudgeQuestion, state: JudgeState): Promise<JudgeAnswer>
}

export class JudgeError extends Error {
  constructor(
    readonly provider: JudgeId,
    readonly questionId: string,
    message: string,
    options?: ErrorOptions,
  ) {
    super(`${provider} could not answer ${questionId}: ${message}`, options)
    this.name = 'JudgeError'
  }
}

export function assertLiveModelMode(provider: JudgeId, env: NodeJS.ProcessEnv = process.env): void {
  if (env.MODEL_MODE !== 'live') {
    throw new Error(
      `${provider} calls a real model; set MODEL_MODE=live to allow it (current: ${env.MODEL_MODE || 'scripted'})`,
    )
  }
}
