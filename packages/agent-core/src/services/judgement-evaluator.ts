import { answersQuestionKind, type CheckStatus } from '@durable-jev/contracts'
import {
  type Judge,
  JudgeError,
  type Judgement,
  type JudgeQuestion,
  type JudgeState,
  type OpenJudgement,
} from '@durable-jev/model-providers'
import {
  feelContext,
  type JudgementRule,
  judgementState,
  type LeafEvaluation,
  type LeafEvaluator,
  type LeafInput,
  type PolicyParameters,
} from '@durable-jev/rule-engine'
import type { HumanGateSession } from './human-gate.js'
import {
  approvalGateFor,
  isConfident,
  isProbability,
  isValidOpenJudgement,
  observationOf,
  storedOpenJudgement,
} from './open-judgement.js'

type ClosedPassWhen = Exclude<JudgementRule['passWhen'], { confidenceAtLeast: unknown }>

function questionFor(ruleId: string, judgement: JudgementRule): JudgeQuestion {
  const identity = {
    questionId: ruleId,
    promptVersion: judgement.promptVersion,
    text: judgement.question.text,
  }
  if (judgement.question.kind === 'choice') {
    return { ...identity, kind: 'choice', options: judgement.question.options }
  }
  return { ...identity, kind: judgement.question.kind }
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
  passWhen: ClosedPassWhen,
  judgement: Judgement,
  parameters: PolicyParameters,
): CheckStatus {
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
  passWhen: ClosedPassWhen,
  judgement: Judgement,
  parameters: PolicyParameters,
): string | number | string[] {
  if ('selectChoicesAtLeast' in passWhen) {
    return selectedChoices(judgement, threshold(passWhen.selectChoicesAtLeast, parameters))
  }
  if (judgement.kind === 'open') throw new Error('an open answer has no closed observed value')
  return judgement.kind === 'choice' ? judgement.choice : judgement.probability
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

function closedPassWhen(rule: JudgementRule, ruleId: string): ClosedPassWhen {
  const { passWhen } = rule
  if ('confidenceAtLeast' in passWhen) {
    throw new Error(`${ruleId} uses confidenceAtLeast without an open question`)
  }
  return passWhen
}

function invalidAnswer(judge: Judge, question: JudgeQuestion): JudgeError {
  return new JudgeError(
    judge.provider,
    question.questionId,
    'invalid judgement or unsupported label',
  )
}

async function askOpen(
  judge: Judge,
  question: JudgeQuestion,
  state: JudgeState,
): Promise<OpenJudgement> {
  const { judgement } = await judge.ask(question, state)
  if (judgement.kind !== 'open' || !isValidOpenJudgement(judgement, state)) {
    throw invalidAnswer(judge, question)
  }
  return judgement
}

function openOutcome(
  judgement: OpenJudgement,
  chainId?: string,
): Pick<LeafEvaluation, 'observedValue'> {
  return { observedValue: observationOf(judgement, chainId) }
}

async function evaluateOpen(
  judge: Judge,
  question: JudgeQuestion,
  rule: JudgementRule,
  state: JudgeState,
  context: { input: LeafInput; gates?: HumanGateSession | undefined; parameters: PolicyParameters },
): Promise<LeafEvaluation> {
  const { input, gates, parameters } = context
  if (!('confidenceAtLeast' in rule.passWhen) || !rule.whenUncertain) {
    throw new Error(`${input.rule.ruleId} is an open question without its confidence settings`)
  }
  const answer =
    storedOpenJudgement(input.previous, state) ?? (await askOpen(judge, question, state))
  const minimum = threshold(rule.passWhen.confidenceAtLeast, parameters)
  if (isConfident(answer, minimum)) {
    return { status: answer.status, ...openOutcome(answer) }
  }
  if (!gates)
    throw new Error(`${input.rule.ruleId} needs a human gate session to wait for a person`)
  const waiting = gates.evaluateGate(input, approvalGateFor(rule.whenUncertain))
  return {
    status: waiting.status,
    ...openOutcome(
      answer,
      typeof waiting.observedValue === 'string' ? waiting.observedValue : undefined,
    ),
  }
}

async function evaluateClosed(
  judge: Judge,
  question: JudgeQuestion,
  rule: JudgementRule,
  state: JudgeState,
  context: { ruleId: string; parameters: PolicyParameters },
): Promise<LeafEvaluation> {
  const passWhen = closedPassWhen(rule, context.ruleId)
  const answer = await judge.ask(question, state)
  if (!validJudgement(question, answer.judgement)) throw invalidAnswer(judge, question)
  return {
    status: gateStatusOf(passWhen, answer.judgement, context.parameters),
    observedValue: observedValueOf(passWhen, answer.judgement, context.parameters),
  }
}

export function judgementEvaluator(judge: Judge, gates?: HumanGateSession): LeafEvaluator {
  return async (input) => {
    const { rule, scope, facts, parameters } = input
    const judgement = rule.judgement
    if (!judgement) throw new Error(`${rule.ruleId} has no semantic question`)
    const state = judgementState(
      judgement.state,
      feelContext(facts, scope, parameters),
    ) as JudgeState
    const question = questionFor(rule.ruleId, judgement)
    if (!answersQuestionKind(judge.capabilities, question.kind)) {
      throw new JudgeError(
        judge.provider,
        question.questionId,
        `cannot answer ${question.kind} questions`,
      )
    }
    if (question.kind === 'open') {
      return evaluateOpen(judge, question, judgement, state, { input, gates, parameters })
    }
    return evaluateClosed(judge, question, judgement, state, { ruleId: rule.ruleId, parameters })
  }
}
