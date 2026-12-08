import { describe, expect, it } from 'vitest'
import { answersQuestionKind, declaredJudges, judgeNameSchema } from './judges.js'

describe('declaredJudges', () => {
  it('declares every judge a rule can name', () => {
    expect(Object.keys(declaredJudges).sort()).toEqual([...judgeNameSchema.options].sort())
  })

  it('keeps open questions with the judges that give a rationale and citations', () => {
    for (const capabilities of Object.values(declaredJudges)) {
      if (answersQuestionKind(capabilities, 'open')) {
        expect(capabilities).toMatchObject({ rationale: true, citations: true })
      }
    }
    expect(answersQuestionKind(declaredJudges.jev, 'open')).toBe(false)
    expect(answersQuestionKind(declaredJudges.llm, 'noul')).toBe(false)
  })
})
