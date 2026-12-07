import { defineEvaluator } from '../../../../index.js'

/** Passes when the claim's amount is in the ledger table; the table is the evaluator's own. */
export const ledgerLookup = defineEvaluator({
  id: 'ledger-lookup',
  description: 'Passes when the ledger holds a row for the claim',
  owner: 'intake',
  migrations: [
    {
      version: 100,
      name: 'ledger',
      sql: 'CREATE TABLE ledger (case_id TEXT PRIMARY KEY);',
    },
  ],
  create:
    ({ db }) =>
    ({ facts }) => {
      const row = db
        .prepare('SELECT case_id FROM ledger WHERE case_id = ?')
        .get(String(facts.root.facts.caseId))
      return { status: row ? 'PASS' : 'FAIL' }
    },
})
