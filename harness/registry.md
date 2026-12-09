# Registry

Format: never reuse an `R-` ID. `Policies` allow `Recurrence threshold` (integer >= 1), `Registry budget` (integer or `none`), `Comment policy` (`keep` or `none-in-code`), and `Lint severity policy` (`any` or `off-or-error`). `Exceptions` takes `none` or `; `-separated `<path or scope>, <reason>, expires YYYY-MM-DD, approved by <person>`. Under `## Removed`, list one tombstone line per removed entry that had taken effect (not a rejected `Effective: pending` proposal) as `- R-0004 <name>: removed YYYY-MM-DD; <reason>; return when <condition>` and delete it when the part returns.

Run `node harness/scripts/loop-check.mjs --help` for flags, TSV output, and exit codes.

Rule text lives in [docs/engineering.md](../docs/engineering.md); each entry records why a check exists and what its removal costs.

## Policies

- Recurrence threshold: 2
- Registry budget: none
- Comment policy: none-in-code
- Lint severity policy: off-or-error

## R-0001: Pre-push gate

- Enforced by: `lefthook pre-push: pnpm check, pnpm replay, pnpm faults with MODEL_MODE=scripted (lefthook.yml)`
- Level: hook
- Reason: the full gate ran only in CI, after a push; a commit that failed knip and jscpd reached the branch unnoticed
- Origin: decision 2026-12-10
- Derived from: R-0002; R-0005; R-0006; R-0007; R-0008; R-0009
- Removal effect: failing work is pushed and found only by CI
- Proof: pending red-green, red 2026-12-10: the installed .git/hooks/pre-push fails on HEAD at knip; replay and faults pass alone; the check step turns green with the M3 fixes
- Effective: 2026-12-10
- Review by: 2027-06-10
- Exceptions: none

## R-0002: Duplicate code

- Enforced by: `jscpd threshold 0, minimum 50 tokens, over packages, domains, apps, tools, eval runner and scripts (.jscpd.json)`
- Level: script
- Reason: duplicates drift apart; shared logic gets one owner. Domains joined the scan when logistics moved there
- Origin: component jscpd
- Derived from: none
- Removal effect: copied logic diverges between the rule core and domains
- Proof: 2026-12-10 red-green, a file copied from packages/store into domains/logistics/src is reported, then gone after removal
- Effective: 2026-12-10
- Review by: 2027-06-10
- Exceptions: none

## R-0003: Protected materials for agents

- Enforced by: `Claude Code permissions.deny for harness/prd.md, domains/*/materials, eval/materials.lock.json, the settings file and CODEOWNERS (.claude/settings.json)`
- Level: hook
- Reason: agents must not reshape source material to make a check pass
- Origin: decision 2026-10-22
- Derived from: R-0010
- Removal effect: an agent edit to policy, cases or mock data is caught only by the materials lock, after the fact
- Proof: pending red-green, red 2026-12-10: new .md and .txt files under domains/logistics/materials are denied; rules.json is likely denied too
- Effective: 2026-12-10
- Review by: 2027-06-10
- Exceptions: none

## R-0004: No comments in code

- Enforced by: `node scripts/check-comments.mjs with the shrink-only lint/comment-baseline.json, in pnpm check`
- Level: script
- Reason: comments go stale and fill agents' context; text belongs in names, types, tests or owned docs. JSDoc of the public domain contract and tool directives stay
- Origin: decision 2026-12-07
- Derived from: none
- Removal effect: explanatory comments return and drift from the code
- Proof: 2026-12-10 red-green, a comment in scripts/manifest.mjs and a commented new file fail, then pass after removal; scripts/check-comments.test.mjs
- Effective: 2026-12-10
- Review by: 2027-06-10
- Exceptions: none

## R-0005: Lint rules are off or error

- Enforced by: `node scripts/check-lint-severity.mjs (biome.json levels and every diagnostic below error), in pnpm check; biome check --error-on-warnings`
- Level: script
- Reason: --error-on-warnings does not fail on info diagnostics; a tolerated diagnostic becomes noise nobody reads
- Origin: decision 2026-12-10
- Derived from: none
- Removal effect: info-level findings pile up unread
- Proof: 2026-12-10 red-green, noNestedTernary set to info is reported, then passes as error; scripts/check-lint-severity.test.mjs
- Effective: 2026-12-10
- Review by: 2027-06-10
- Exceptions: none

## R-0006: Complexity by module depth

- Enforced by: `Biome noExcessiveCognitiveComplexity 15 in the rule-core packages and 10 elsewhere, noExcessiveLinesPerFunction 100 (tests exempt), noExcessiveLinesPerFile 500; per-file baseline overrides (biome.json)`
- Level: lint
- Reason: deep modules may hold denser logic behind a small interface; shallow code stays simple; code within the limits is not split for its own sake
- Origin: decision 2026-12-10
- Derived from: none
- Removal effect: functions and files grow until they are hard to change
- Proof: 2026-12-10 red-green, a function of complexity 14 fails in tools/launcher and passes in packages/store
- Effective: 2026-12-10
- Review by: 2027-06-10
- Exceptions: none

## R-0007: Unused code

- Enforced by: `knip with includeEntryExports; the domain contract's entry exports are its public API (knip.json)`
- Level: script
- Reason: dead code costs reading time and hides the live paths
- Origin: component knip
- Derived from: none
- Removal effect: unused exports, files and dependencies accumulate
- Proof: 2026-12-10 red-green, an unused exported type in packages/domain-contract/src/define-tool.ts is reported (the old src/** exemption hid it), then passes after removal
- Effective: 2026-12-10
- Review by: 2027-06-10
- Exceptions: apps/agent dependency @durable-jev/domain-logistics, loaded by a dynamic import named from DOMAINS, expires 2027-06-10, approved by owner

## R-0008: Lint and format

- Enforced by: `biome check --error-on-warnings (biome.json, lint/no-url-pathname.grit); staged files at pre-commit (lefthook.yml)`
- Level: lint
- Reason: one owner for formatting, naming, promise handling and Windows-safe paths
- Origin: component Biome
- Derived from: none
- Removal effect: style and correctness drift between agents
- Proof: pending red-green, not proved yet
- Effective: 2026-10-19
- Review by: 2027-06-10
- Exceptions: none

## R-0009: Types and declared APIs

- Enforced by: `pnpm typecheck (tsconfig.base.json, tsconfig.declared-api.json); domain contract API snapshot (scripts/domain-contract-api.mjs --check)`
- Level: type
- Reason: types are the first reviewer; the domain contract must not change unnoticed
- Origin: component TypeScript
- Derived from: none
- Removal effect: type errors and contract drift reach domains
- Proof: pending red-green, not proved yet
- Effective: 2026-10-22
- Review by: 2027-06-10
- Exceptions: none

## R-0010: Materials lock

- Enforced by: `node scripts/materials-lock.mjs --check against eval/materials.lock.json, in pnpm check`
- Level: script
- Reason: protected material changes need the owner's deliberate re-lock
- Origin: decision 2026-10-22
- Derived from: none
- Removal effect: protected material can change through the shell unnoticed
- Proof: pending red-green, not proved yet
- Effective: 2026-10-22
- Review by: 2027-06-10
- Exceptions: none

## R-0011: Dependency boundaries and architecture graph

- Enforced by: `dependency-cruiser (.dependency-cruiser.cjs); scripts/architecture-graph.mjs --check`
- Level: script
- Reason: dependencies point inward, the pure core does no IO, the diagram matches the code
- Origin: component dependency-cruiser
- Derived from: none
- Removal effect: layers and domains couple silently; the diagram misleads
- Proof: pending red-green, not proved yet
- Effective: 2026-10-22
- Review by: 2027-06-10
- Exceptions: none

## R-0012: Documents and vocabulary

- Enforced by: `scripts/check-docs.mjs (registration and local links); scripts/check-vocabulary.mjs (retired terms)`
- Level: script
- Reason: one owner per document, no dead links, one term per concept
- Origin: decision 2026-11-07
- Derived from: none
- Removal effect: unregistered documents, broken links and retired terms return
- Proof: pending red-green, not proved yet
- Effective: 2026-11-07
- Review by: 2027-06-10
- Exceptions: none

## R-0013: Domain check

- Enforced by: `node tools/domain-check/dist/main.js --all, in pnpm check`
- Level: script
- Reason: every domain validates against the domain contract
- Origin: decision 2026-12-07
- Derived from: R-0009
- Removal effect: a domain that breaks the contract loads at run time and fails there
- Proof: pending red-green, not proved yet
- Effective: 2026-12-07
- Review by: 2027-06-10
- Exceptions: none

## R-0014: Commit messages and secrets

- Enforced by: `commitlint (commitlint.config.mjs) at commit-msg and on pull requests; gitleaks on staged changes and the full history in CI`
- Level: hook
- Reason: history says what each change touched; keys in history cannot be taken back
- Origin: decision 2026-10-22
- Derived from: none
- Removal effect: unreadable history; leaked secrets
- Proof: pending red-green, not proved yet
- Effective: 2026-10-22
- Review by: 2027-06-10
- Exceptions: none

## R-0015: CI gate

- Enforced by: `.github/workflows/check.yml: pnpm check, replay, faults, experiment controls, audit and secret scan on Linux; build, tests, replay and faults on Windows`
- Level: ci
- Reason: the shared gate and the Windows demo path
- Origin: decision 2026-10-22
- Derived from: R-0001
- Removal effect: breakage on another machine or OS is found by the presenter
- Proof: pending red-green, not proved yet
- Effective: 2026-10-22
- Review by: 2027-06-10
- Exceptions: none

## R-0016: Project skill mirrors

- Enforced by: `node scripts/check-skill-mirrors.mjs, in pnpm check`
- Level: script
- Reason: Claude Code reads .claude/skills and other agents read .agents/skills; symlinks are off in this checkout, so the project-owned carryon skill has two copies
- Origin: decision 2026-12-10
- Derived from: none
- Removal effect: one agent follows a stale copy of the skill
- Proof: 2026-12-10 red-green, a line appended to .claude/skills/carryon/SKILL.md fails, then passes after copying again
- Effective: 2026-12-10
- Review by: 2027-06-10
- Exceptions: none

## Removed
