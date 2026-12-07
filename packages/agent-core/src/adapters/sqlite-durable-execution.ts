import { type Db, runOnce } from '@durable-jev/store'
import type { DurableExecution } from '../ports/index.js'

export function sqliteDurableExecution(db: Db): DurableExecution {
  return { once: (operation, apply) => runOnce(db, operation, apply) }
}
