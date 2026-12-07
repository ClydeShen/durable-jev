import type { ReadOnlySqlDatabase } from '@durable-jev/domain-contract'
import type { Db } from '@durable-jev/store'

class WriteRefusedError extends Error {
  constructor(sql: string) {
    super(`a read tool may only read; refused statement: ${sql.trim().slice(0, 80)}`)
    this.name = 'WriteRefusedError'
  }
}

export function readOnlyDatabase(db: Db): ReadOnlySqlDatabase {
  return {
    prepare(sql) {
      const statement = db.prepare(sql)
      if (!statement.readonly) throw new WriteRefusedError(sql)
      return {
        get: (...parameters) => statement.get(...parameters),
        all: (...parameters) => statement.all(...parameters),
      }
    },
  }
}
