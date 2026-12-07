import { createHash } from 'node:crypto'
import { canonicalJson } from '@durable-jev/contracts'
import type { JudgeQuestion, JudgeState } from './judge.js'

export function judgeInputHash(question: JudgeQuestion, state: JudgeState): string {
  return createHash('sha256').update(canonicalJson({ question, state })).digest('hex')
}
