/**
 * A schema migration for a domain's own tables. Same shape as the store's migrations, so a
 * domain never imports the store. Versions are applied in ascending order, once each; a domain
 * numbers its migrations from 100 so they never collide with the rule core's.
 *
 * @example
 * { version: 100, name: 'claim notes', sql: 'CREATE TABLE claim_notes (note_id TEXT PRIMARY KEY);' }
 */
export interface Migration {
  version: number
  name: string
  sql: string
}
