import { type Db, runOnce } from '@durable-jev/store'
import type { DurableExecution } from '../ports/index.js'

/** The SQLite adapter of {@link DurableExecution}: the `operations` table of the agent's store. */
export function sqliteDurableExecution(db: Db): DurableExecution {
  return { once: (operation, apply) => runOnce(db, operation, apply) }
}
