import type { CheckStatus } from '@durable-jev/contracts'
import {
  type Judge,
  JudgeError,
  type Judgement,
  type JudgeQuestion,
  type JudgeState,
} from '@durable-jev/model-providers'
import {
  feelContext,
  type JudgementRule,
  judgementState,
  type LeafEvaluator,
  type PolicyParameters,
} from '@durable-jev/rule-engine'

function questionFor(ruleId: string, judgement: JudgementRule): JudgeQuestion {
  const identity = {
    questionId: ruleId,
    promptVersion: judgement.promptVersion,
    text: judgement.question.text,
  }
  return judgement.question.kind === 'choice'
    ? { ...identity, kind: 'choice', options: judgement.question.options }
    : { ...identity, kind: 'noul' }
}

function threshold(value: number | string, parameters: PolicyParameters): number {
  return typeof value === 'number' ? value : Number(parameters[value])
}

/** Every label at or above the threshold, most likely first; the answer's choice at least. */
function selectedChoices(judgement: Judgement, minimum: number): string[] {
  if (judgement.kind !== 'choice') return []
  const likely = Object.entries(judgement.probabilities ?? {})
    .filter(([, probability]) => probability >= minimum)
    .sort(([, left], [, right]) => right - left)
    .map(([label]) => label)
  return likely.includes(judgement.choice) ? likely : [judgement.choice, ...likely]
}

function gateStatusOf(
  passWhen: JudgementRule['passWhen'],
  judgement: Judgement,
  parameters: PolicyParameters,
): CheckStatus {
  if ('confidenceAtLeast' in passWhen) return 'ERROR'
  if ('selectChoicesAtLeast' in passWhen) return judgement.kind === 'choice' ? 'PASS' : 'ERROR'
  if ('choiceIn' in passWhen) {
    if (judgement.kind !== 'choice') return 'ERROR'
    return passWhen.choiceIn.includes(judgement.choice) ? 'PASS' : 'FAIL'
  }
  if (judgement.kind !== 'noul') return 'ERROR'
  if ('probabilityAtLeast' in passWhen) {
    return judgement.probability >= threshold(passWhen.probabilityAtLeast, parameters)
      ? 'PASS'
      : 'FAIL'
  }
  return judgement.probability <= threshold(passWhen.probabilityAtMost, parameters)
    ? 'PASS'
    : 'FAIL'
}

function observedValueOf(
  passWhen: JudgementRule['passWhen'],
  judgement: Judgement,
  parameters: PolicyParameters,
): string | number | string[] {
  if ('selectChoicesAtLeast' in passWhen) {
    return selectedChoices(judgement, threshold(passWhen.selectChoicesAtLeast, parameters))
  }
  if (judgement.kind === 'open') throw new Error('open judgements are not evaluated yet')
  return judgement.kind === 'choice' ? judgement.choice : judgement.probability
}

function isProbability(value: number): boolean {
  return Number.isFinite(value) && value >= 0 && value <= 1
}

function validJudgement(question: JudgeQuestion, judgement: Judgement): boolean {
  if (question.kind === 'noul' && judgement.kind === 'noul')
    return isProbability(judgement.probability)
  if (question.kind !== 'choice' || judgement.kind !== 'choice') return false
  return (
    Object.hasOwn(question.options, judgement.choice) &&
    (judgement.confidence === undefined || isProbability(judgement.confidence)) &&
    Object.entries(judgement.probabilities ?? {}).every(
      ([label, value]) => Object.hasOwn(question.options, label) && isProbability(value),
    )
  )
}

export function judgementEvaluator(judge: Judge): LeafEvaluator {
  return async ({ rule, scope, facts, parameters }) => {
    const judgement = rule.judgement
    if (!judgement) throw new Error(`${rule.ruleId} has no semantic question`)
    const state = judgementState(
      judgement.state,
      feelContext(facts, scope, parameters),
    ) as JudgeState
    const question = questionFor(rule.ruleId, judgement)
    const answer = await judge.ask(question, state)
    if (!validJudgement(question, answer.judgement)) {
      throw new JudgeError(
        judge.provider,
        question.questionId,
        'invalid judgement or unsupported label',
      )
    }
    return {
      status: gateStatusOf(judgement.passWhen, answer.judgement, parameters),
      observedValue: observedValueOf(judgement.passWhen, answer.judgement, parameters),
    }
  }
}
