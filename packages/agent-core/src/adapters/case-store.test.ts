import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { businessCaseSchema } from '@durable-jev/contracts'
import { openStore } from '@durable-jev/store'
import { describe, expect, it } from 'vitest'
import { CaseStore, caseMigrations } from './case-store.js'

const stored = {
  caseId: 'C-1',
  correlationId: 'corr-1',
  caseRevision: 1,
  entityVersions: {},
}

describe('CaseStore storage upgrade', () => {
  it('keeps a case and its completion time when a store made by migrations 10 and 11 is reopened', () => {
    const directory = mkdtempSync(join(tmpdir(), 'case-store-'))
    const path = join(directory, 'cases.sqlite')
    const old = openStore(
      path,
      caseMigrations.filter(({ version }) => version <= 11),
    )
    old
      .prepare(
        'INSERT INTO cases (case_id, shipment_json, dispatched_at, updated_at) VALUES (?, ?, ?, ?)',
      )
      .run('C-1', JSON.stringify(stored), '2026-11-02T09:00:00.000Z', '2026-11-02T09:00:00.000Z')
    old.close()

    const store = CaseStore.open(path, businessCaseSchema.parse)
    expect(store.caseRecord('C-1')).toEqual({
      data: stored,
      completedAt: '2026-11-02T09:00:00.000Z',
      updatedAt: '2026-11-02T09:00:00.000Z',
    })
    store.db.close()
  })

  it('works on a fresh store', () => {
    const store = CaseStore.open(':memory:', businessCaseSchema.parse)
    store.putCase(stored, '2026-11-02T08:00:00.000Z')
    store.markCompleted('C-1', '2026-11-02T09:00:00.000Z')
    expect(store.cases()).toEqual([
      {
        data: stored,
        completedAt: '2026-11-02T09:00:00.000Z',
        updatedAt: '2026-11-02T09:00:00.000Z',
      },
    ])
  })
})
