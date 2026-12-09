# Registry

<!-- Template: fill each placeholder in the example entry, or delete the entry. Keep the Policies at their defaults until the user chooses another value. Remove this comment. -->

Format: never reuse an `R-` ID. `Policies` allow `Recurrence threshold` (integer >= 1), `Registry budget` (integer or `none`), `Comment policy` (`keep` or `none-in-code`), and `Lint severity policy` (`any` or `off-or-error`). `Exceptions` takes `none` or `; `-separated `<path or scope>, <reason>, expires YYYY-MM-DD, approved by <person>`. Under `## Removed`, list one tombstone line per removed entry that had taken effect (not a rejected `Effective: pending` proposal) as `- R-0004 <name>: removed YYYY-MM-DD; <reason>; return when <condition>` and delete it when the part returns.

Run `node harness/scripts/loop-check.mjs --help` for flags, TSV output, and exit codes.

## Policies

- Recurrence threshold: 2
- Registry budget: none
- Comment policy: keep
- Lint severity policy: any

## R-0001: <rule or check name>

- Enforced by: `<tool and rule, and the file that configures it>`
- Level: `<structure, type, lint, test, hook, ci, script, text or review>`
- Reason: `<why the rule exists>`
- Origin: `<L-0001, decision YYYY-MM-DD, component <name> or external <name>>`
- Derived from: `<the rules it follows from: INTENT IDs, R- IDs or code locations such as db/schema.sql#comments.body; or none>`
- Removal effect: `<what goes wrong when the rule is removed>`
- Proof: `<YYYY-MM-DD red-green, and where the output is>`
- Effective: `<pending until the change takes effect, then YYYY-MM-DD, the day the user approved it>`
- Interim for: `<check that would replace it, or none known; delete this line unless Level is text or review>`
- Review by: `<YYYY-MM-DD>`
- Exceptions: none

## Removed
