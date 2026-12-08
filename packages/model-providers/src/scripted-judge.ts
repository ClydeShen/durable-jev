import { declaredJudges, type JudgeCapabilities } from '@durable-jev/contracts'
import { judgeInputHash } from './input-hash.js'
import {
  type Judge,
  type JudgeAnswer,
  JudgeError,
  type Judgement,
  type JudgeQuestion,
  type JudgeState,
} from './judge.js'

export interface ScriptedJudgement {
  questionId: string
  inputHash?: string
  stateIncludes?: string
  judgement: Judgement
}

export class ScriptedJudge implements Judge {
  readonly provider = 'scripted'
  readonly capabilities: JudgeCapabilities = declaredJudges.scripted
  readonly modelId = 'scripted'

  constructor(private readonly script: readonly ScriptedJudgement[]) {}

  async ask(question: JudgeQuestion, state: JudgeState): Promise<JudgeAnswer> {
    const inputHash = judgeInputHash(question, state)
    const entry = this.findEntry(question.questionId, inputHash, state)
    if (!entry) {
      throw new JudgeError(this.provider, question.questionId, `no script for ${inputHash}`)
    }
    return {
      questionId: question.questionId,
      promptVersion: question.promptVersion,
      provider: this.provider,
      modelId: this.modelId,
      inputHash,
      judgement: entry.judgement,
      raw: entry.judgement,
      usage: 'unknown',
      durationMs: 0,
    }
  }

  private findEntry(
    questionId: string,
    inputHash: string,
    state: JudgeState,
  ): ScriptedJudgement | undefined {
    const forQuestion = this.script.filter((entry) => entry.questionId === questionId)
    const serializedState = JSON.stringify(state)
    return (
      forQuestion.find((entry) => entry.inputHash === inputHash) ??
      forQuestion.find(
        (entry) =>
          entry.stateIncludes !== undefined && serializedState.includes(entry.stateIncludes),
      ) ??
      forQuestion.find(
        (entry) => entry.inputHash === undefined && entry.stateIncludes === undefined,
      )
    )
  }
}
