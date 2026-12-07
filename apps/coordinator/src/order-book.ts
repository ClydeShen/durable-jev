import type { BusinessCase } from '@durable-jev/contracts'
import { type Db, type Migration, migrate, openDatabase } from '@durable-jev/store'

export const orderBookMigrations: readonly Migration[] = [
  {
    version: 1,
    name: 'orders entered in the console',
    sql: `
      CREATE TABLE orders (
        case_id TEXT PRIMARY KEY,
        shipment_json TEXT NOT NULL
      );
    `,
  },
  {
    version: 2,
    name: 'generic case column name',
    sql: 'ALTER TABLE orders RENAME COLUMN shipment_json TO case_json;',
  },
]

/** The orders entered in the console, as first submitted, so a case can start over from them. */
export class OrderBook {
  private constructor(
    private readonly db: Db,
    private readonly parse: (input: unknown) => BusinessCase,
  ) {}

  static open(path: string, parse: (input: unknown) => BusinessCase): OrderBook {
    const db = openDatabase(path)
    migrate(db, orderBookMigrations)
    return new OrderBook(db, parse)
  }

  put(entered: BusinessCase) {
    this.db
      .prepare('INSERT INTO orders (case_id, case_json) VALUES (?, ?)')
      .run(entered.caseId, JSON.stringify(entered))
  }

  original(caseId: string): BusinessCase | undefined {
    const row = this.db
      .prepare<[string], { case_json: string }>('SELECT case_json FROM orders WHERE case_id = ?')
      .get(caseId)
    return row && this.parse(JSON.parse(row.case_json))
  }

  clear() {
    this.db.exec('DELETE FROM orders')
  }
}
