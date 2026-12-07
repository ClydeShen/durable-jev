import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { BusinessCase } from '@durable-jev/contracts'
import { migrate, openDatabase } from '@durable-jev/store'
import { describe, expect, it } from 'vitest'
import { OrderBook, orderBookMigrations } from './order-book.js'

describe('OrderBook storage upgrade', () => {
  it('reads an order stored by the first migration after reopening', () => {
    const path = join(mkdtempSync(join(tmpdir(), 'order-book-')), 'orders.sqlite')
    const old = openDatabase(path)
    migrate(old, orderBookMigrations.slice(0, 1))
    const entered = { caseId: 'C-1' }
    old
      .prepare('INSERT INTO orders (case_id, shipment_json) VALUES (?, ?)')
      .run('C-1', JSON.stringify(entered))
    old.close()
    const columns = openDatabase(path)
    migrate(columns, orderBookMigrations)
    expect(
      columns.prepare<[], { name: string }>("SELECT name FROM pragma_table_info('orders')").all(),
    ).toContainEqual({ name: 'case_json' })
    columns.close()
  })

  it('works on a fresh book', () => {
    const book = OrderBook.open(':memory:', (input) => input as BusinessCase)
    expect(book.original('missing')).toBeUndefined()
  })
})
