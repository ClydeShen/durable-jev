import { declaredJudges } from '@durable-jev/contracts'
import { OperationConflictError, openStore } from '@durable-jev/store'
import { describe, expect, it } from 'vitest'
import type { CaseRecord, CaseRepository, DurableExecution, Judge } from '../ports/index.js'
import { CaseStore } from './case-store.js'
import { sqliteDurableExecution } from './sqlite-durable-execution.js'

const caseStoreIsARepository = (store: CaseStore): CaseRepository => store
const sqliteIsDurable = (db: Parameters<typeof sqliteDurableExecution>[0]): DurableExecution =>
  sqliteDurableExecution(db)
const recordOf = (repository: CaseRepository, caseId: string): CaseRecord | undefined =>
  repository.caseRecord(caseId)
const judgeProvider = (judge: Judge) => judge.provider

const operation = { operationId: 'op-1', kind: 'reserve', request: { leg: 'LEG-1' } }

describe('sqliteDurableExecution', () => {
  it('runs the effect once and answers a duplicate with the stored result', () => {
    const durable = sqliteDurableExecution(openStore(':memory:', []))
    let runs = 0
    const apply = () => ({ reservationId: `RES-${++runs}` })
    expect(durable.once(operation, apply)).toEqual({
      status: 'applied',
      result: { reservationId: 'RES-1' },
    })
    expect(durable.once(operation, apply)).toEqual({
      status: 'duplicate',
      result: { reservationId: 'RES-1' },
    })
    expect(runs).toBe(1)
  })

  it('refuses the same operation id with a different request, without running the effect', () => {
    const durable = sqliteDurableExecution(openStore(':memory:', []))
    durable.once(operation, () => 'first')
    let ran = false
    expect(() =>
      durable.once({ ...operation, request: { leg: 'LEG-2' } }, () => {
        ran = true
      }),
    ).toThrow(OperationConflictError)
    expect(ran).toBe(false)
  })
})

describe('port conformance', () => {
  it('lets the case store stand in for the persistence port', () => {
    const store = CaseStore.open(':memory:', (input) => input as never)
    expect(recordOf(caseStoreIsARepository(store), 'none')).toBeUndefined()
    expect(sqliteIsDurable(store.db).once(operation, () => 1).status).toBe('applied')
    expect(
      judgeProvider({
        provider: 'scripted',
        capabilities: declaredJudges.scripted,
        ask: async () => Promise.reject(),
      }),
    ).toBe('scripted')
  })
})
