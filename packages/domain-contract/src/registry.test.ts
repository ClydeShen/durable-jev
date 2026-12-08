import Database from 'better-sqlite3'
import { describe, expect, it } from 'vitest'
import type { SqlDatabase } from './define-evaluator.js'
import {
  caseStatuses,
  evaluationKinds,
  extensionPoints,
  judgeNames,
  questionKinds,
  ruleStatuses,
} from './registry.js'
import minimal from './test-fixtures/minimal/src/index.js'

describe('registry', () => {
  it('lists the six evaluation kinds and the rule statuses of the contracts', () => {
    expect(evaluationKinds).toEqual([
      'expression',
      'code',
      'lookupTable',
      'judgement',
      'humanGate',
      'combinator',
    ])
    expect(ruleStatuses).toContain('WAITING_HUMAN')
  })

  it('lists the judges a rule can name and the question kinds it can ask', () => {
    expect(judgeNames).toEqual(['scripted', 'jev', 'llm'])
    expect(questionKinds).toEqual(['choice', 'noul', 'open'])
  })

  it('describes every extension point in one line', () => {
    expect(Object.keys(extensionPoints)).toEqual([
      'rulePack',
      'facts',
      'evaluators',
      'tools',
      'investigations',
      'completion',
      'agents',
      'roles',
      'cases',
      'presentation',
    ])
    for (const description of Object.values(extensionPoints)) {
      expect(description).not.toContain('\n')
    }
  })
})

describe('caseStatuses', () => {
  it('lists the generic statuses a domain labels', () => {
    expect(caseStatuses).toEqual([
      'SUBMITTED',
      'EVALUATING',
      'ON_HOLD',
      'AWAITING_HUMAN',
      'READY',
      'COMPLETED',
      'TECHNICAL_FAILURE',
    ])
  })
})

describe('SqlDatabase', () => {
  it('is satisfied by a better-sqlite3 database, which runs the minimal evaluator', async () => {
    const db: SqlDatabase = new Database(':memory:')
    const evaluator = minimal.evaluators[0]
    if (!evaluator) throw new Error('the minimal domain declares an evaluator')
    for (const migration of evaluator.migrations ?? []) db.exec(migration.sql)
    const evaluate = evaluator.create({
      db,
      durable: { once: (_operation, apply) => ({ status: 'applied', result: apply() }) },
      materialsDirectory: minimal.materialsDirectory,
    })
    const input = { facts: { root: { facts: { caseId: 'CLM-001' } } } } as unknown as Parameters<
      typeof evaluate
    >[0]
    expect(await evaluate(input)).toEqual({ status: 'FAIL' })
    db.prepare('INSERT INTO ledger (case_id) VALUES (?)').run('CLM-001')
    expect(await evaluate(input)).toEqual({ status: 'PASS' })
  })
})
