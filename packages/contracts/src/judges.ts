import { z } from 'zod'

export const judgeNameSchema = z.enum(['scripted', 'jev', 'llm'])
export type JudgeName = z.infer<typeof judgeNameSchema>

export const questionKindSchema = z.enum(['choice', 'noul', 'open'])
export type QuestionKind = z.infer<typeof questionKindSchema>

/** What a judge answers and what its answers carry beyond the judgement itself. */
export interface JudgeCapabilities {
  questionKinds: readonly QuestionKind[]
  probabilities: boolean
  rationale: boolean
  citations: boolean
}

/** The capabilities a rule may rely on when it names a judge. */
export const declaredJudges: Readonly<Record<JudgeName, JudgeCapabilities>> = {
  scripted: {
    questionKinds: ['choice', 'noul', 'open'],
    probabilities: true,
    rationale: true,
    citations: true,
  },
  jev: {
    questionKinds: ['choice', 'noul'],
    probabilities: true,
    rationale: false,
    citations: false,
  },
  llm: { questionKinds: ['open'], probabilities: false, rationale: true, citations: true },
}

export function answersQuestionKind(capabilities: JudgeCapabilities, kind: QuestionKind): boolean {
  return capabilities.questionKinds.includes(kind)
}
