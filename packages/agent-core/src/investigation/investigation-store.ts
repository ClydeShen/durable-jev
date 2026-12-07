import type { ConversationId } from '@durable-jev/agent-harness'
import type { Db, Migration } from '@durable-jev/store'

/** The table of investigations; an agent that hosts an investigation desk applies it. */
export const investigationMigrations: readonly Migration[] = [
  {
    version: 101,
    name: 'investigations',
    sql: `
      CREATE TABLE investigations (
        investigation_id TEXT PRIMARY KEY,
        case_id TEXT NOT NULL,
        conversation_id INTEGER NOT NULL UNIQUE,
        status TEXT NOT NULL,
        body_json TEXT NOT NULL
      );
    `,
  },
]

type InvestigationStatus = 'RUNNING' | 'PROPOSED' | 'ESCALATED' | 'CONFIRMED' | 'REJECTED' | 'STALE'

/**
 * One investigation of a case revision. `proposal` is what a person reviews: the model's
 * proposal, the details the domain's `accepts` returned, and the model's `rationale`.
 */
export interface Investigation<Incident extends object = object> {
  investigationId: string
  caseId: string
  caseRevision: number
  conversationId: ConversationId
  incident: Incident
  status: InvestigationStatus
  proposal?: Record<string, unknown> & { rationale: string }
  escalation?: string
  decidedBy?: { id: string; role: string; at: string }
  startedAt: string
}

type Row = { body_json: string }

/** Keeps investigations in the agent's own database. */
export class InvestigationStore {
  constructor(private readonly db: Db) {}

  put(investigation: Investigation): void {
    this.db
      .prepare(
        `INSERT INTO investigations (investigation_id, case_id, conversation_id, status, body_json)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT (investigation_id) DO UPDATE SET status = excluded.status, body_json = excluded.body_json`,
      )
      .run(
        investigation.investigationId,
        investigation.caseId,
        investigation.conversationId,
        investigation.status,
        JSON.stringify(investigation),
      )
  }

  get(investigationId: string): Investigation | undefined {
    const row = this.db
      .prepare<[string], Row>('SELECT body_json FROM investigations WHERE investigation_id = ?')
      .get(investigationId)
    return row && JSON.parse(row.body_json)
  }

  byConversation(conversationId: ConversationId): Investigation | undefined {
    const row = this.db
      .prepare<[number], Row>('SELECT body_json FROM investigations WHERE conversation_id = ?')
      .get(conversationId)
    return row && JSON.parse(row.body_json)
  }

  ofCase(caseId: string): Investigation[] {
    return this.db
      .prepare<[string], Row>(
        'SELECT body_json FROM investigations WHERE case_id = ? ORDER BY investigation_id',
      )
      .all(caseId)
      .map((row) => JSON.parse(row.body_json))
  }

  running(): Investigation[] {
    return this.db
      .prepare<[], Row>("SELECT body_json FROM investigations WHERE status = 'RUNNING'")
      .all()
      .map((row) => JSON.parse(row.body_json))
  }
}
