import { type Shipment, shipmentSchema } from '@durable-jev/contracts'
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
  private constructor(private readonly db: Db) {}

  static open(path: string): OrderBook {
    const db = openDatabase(path)
    migrate(db, orderBookMigrations)
    return new OrderBook(db)
  }

  put(shipment: Shipment) {
    this.db
      .prepare('INSERT INTO orders (case_id, case_json) VALUES (?, ?)')
      .run(shipment.caseId, JSON.stringify(shipment))
  }

  original(caseId: string): Shipment | undefined {
    const row = this.db
      .prepare<[string], { case_json: string }>('SELECT case_json FROM orders WHERE case_id = ?')
      .get(caseId)
    return row && shipmentSchema.parse(JSON.parse(row.case_json))
  }

  clear() {
    this.db.exec('DELETE FROM orders')
  }
}
