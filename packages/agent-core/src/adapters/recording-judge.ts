import type { Judge, JudgeAnswer, JudgeQuestion, JudgeState } from '@durable-jev/model-providers'

export class RecordingJudge implements Judge {
  readonly answers: JudgeAnswer[] = []

  constructor(private readonly inner: Judge) {}

  get provider(): Judge['provider'] {
    return this.inner.provider
  }

  get capabilities(): Judge['capabilities'] {
    return this.inner.capabilities
  }

  async ask(question: JudgeQuestion, state: JudgeState): Promise<JudgeAnswer> {
    const answer = await this.inner.ask(question, state)
    this.answers.push(answer)
    return answer
  }
}
