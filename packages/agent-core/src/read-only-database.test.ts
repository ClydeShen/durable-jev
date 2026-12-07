import { openDatabase } from '@durable-jev/store'
import { describe, expect, it } from 'vitest'
import { readOnlyDatabase } from './read-only-database.js'

function fixture() {
  const db = openDatabase(':memory:')
  db.exec(
    "CREATE TABLE notes (id INTEGER PRIMARY KEY, text TEXT); INSERT INTO notes (text) VALUES ('a')",
  )
  return { db, readOnly: readOnlyDatabase(db) }
}

describe('readOnlyDatabase', () => {
  it('reads rows through get and all', () => {
    const { readOnly } = fixture()
    expect(readOnly.prepare('SELECT text FROM notes WHERE id = ?').get(1)).toEqual({ text: 'a' })
    expect(readOnly.prepare('SELECT text FROM notes').all()).toEqual([{ text: 'a' }])
  })

  it.each([
    "INSERT INTO notes (text) VALUES ('b')",
    "UPDATE notes SET text = 'b'",
    'DELETE FROM notes',
    'CREATE TABLE other (id INTEGER)',
    'DROP TABLE notes',
    "INSERT INTO notes (text) VALUES ('b') RETURNING id",
  ])('refuses %s and leaves the data unchanged', (sql) => {
    const { db, readOnly } = fixture()
    expect(() => readOnly.prepare(sql)).toThrow('a read tool may only read')
    expect(db.prepare('SELECT text FROM notes').all()).toEqual([{ text: 'a' }])
  })

  it('exposes no way to run or execute a statement', () => {
    const { readOnly } = fixture()
    const statement = readOnly.prepare('SELECT 1') as unknown as Record<string, unknown>
    expect(Object.keys(statement).sort()).toEqual(['all', 'get'])
    expect('exec' in readOnly).toBe(false)
  })
})
