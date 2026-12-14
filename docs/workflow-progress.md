# Post-baseline progress and effort

All work here is measured after the frozen [baseline](baseline.md). Branch and archive identities
are maintained in [branch-strategy.md](branch-strategy.md); task-level acceptance is in
[the roadmap](../harness/roadmap.md). This file owns current milestone status and the effort ledger history.

## Milestone status

Milestone scope and acceptance are owned by [branch-strategy.md](branch-strategy.md); direction by
[spec.md, section 18](../harness/spec.md#18-direction-durable-agent-rule-core-and-domains-owner-accepted-2026-12-07).

| Milestone | Status | Remaining acceptance work |
|---|---|---|
| M1 domain contract | Accepted by the owner 2026-12-07; archived as `milestone/01-domain-contract` | - |
| M2 logistics domain | Accepted by the owner 2026-12-08; archived as `milestone/02-logistics-domain` | Owner-side protection update for `domains/*/materials` in `.claude/settings.json` |
| M3 LLM judgement | Ready for owner acceptance on `feat/durable-policy-workflow` (DP-01–DP-10 complete); scripted and browser checks pass | Owner inspection of code structure and live UI behavior; create `milestone/03-llm-judgement` archive after acceptance (live LLM calls remain gated by spec §17) |
| M4 insurance domain | DP-14 complete; DP-15 defect fixes & `DOMAINS=insurance` runtime check verified (awaiting owner material review & lock) | Owner material review, `pnpm materials:lock`, and `milestone/04-insurance-domain` archive after acceptance |
| M5 cloud mapping | Not started | Every component mapped with sources; `terraform validate` passes |
| M6 formal verification | Not started | Every reachable state within the approved bounds checked, every INTENT constraint holds; recorded runs conform to the model |
| Optional: logistics-insurance A2A collaboration | Not started | - |

M1 and M2 are accepted and archived.

## Evidence index

| Evidence | Owner | Boundary |
|---|---|---|
| P1 threshold changes and order continuity | [policy-change-experiment.md](archive/policy-change-experiment.md) | Scripted policy/recovery characterization |
| P2/P3 approval/evidence changes | [gate-change-experiment.md](archive/gate-change-experiment.md) | Scripted migration and synthetic authoring rehearsals |
| Offer investigation strategies | [investigation-experiment.md](archive/investigation-experiment.md) | Authored strategies, Pi memory/SQLite recovery controls |
| Selected real semantic judgments | [jev-probe.md](archive/jev-probe.md) | Bounded development probes; no blind accuracy or authoring-cost conclusion |
| Open-question drafts and document tools | [open-question-pilot.md](archive/open-question-pilot.md) | Delivery-agent drafts plus separate scripted tool/process-recovery evidence |
| M1 domain contract checks | `pnpm check` on `feat/durable-policy-workflow` (2026-12-07): 293 tests; API snapshot, guide coverage and size budgets, vocabulary, boundary rules and `domain:check --all` pass; `pnpm replay` 8 cases with 0 failing steps; `pnpm faults` all scenarios held | Scripted checks only. `domains/` holds no domain, so `domain:check` ran only on the test fixture; boundary rule for domains exercised on temporary folders; no live model calls |
| M2 logistics domain checks | `pnpm check` at `fac4ba4` (2026-12-08): 422 tests, including the OpenAPI drift test, route-response parsing for all 19 endpoints, the console guard against logistics words and agent-core layer rules; `pnpm replay` 8 cases, 0 failing steps; `pnpm faults` all scenarios held; `pnpm domain:check logistics` passes; materials moved as 22 identical renames, lock check passes. Runtime: the console driven in a browser against `milestone/01-domain-contract`, native and A2A, `MODEL_MODE=scripted`: scenes 1–8 and the Policy dialog match (new-order form screenshots byte-identical, role menu, colours and service controls identical, no browser or server errors); a 55-step API script returns identical statuses, differing only by the planned wire and endpoint renames | Scripted model only, no live requests; playback speeds other than real time, the A2A new-order form and A2A scenes 3 and 5–7 not exercised; screenshots kept outside the repository |
| M3 LLM judgement checks, work packages 1–4 | At `ecb62e3` (2026-12-14): `pnpm check` passes with 485 tests; `pnpm faults` all scenarios held, F01–F18 rows identical to the run before the change, F19–F22 pass; `pnpm replay` 8 cases, 0 failing steps. Breaking the citation check fails F21; dropping the stored answer or accepting `UNCERTAIN` as confident fails F19 and F22 | Scripted answers on a synthetic domain only; no live model calls; the running console was not driven, and it does not show rationale and citations yet (work package 5) |
| M3 LLM judgement and UI separation checks (DP-01–DP-10) | Commits `f0480c1` (code) and `d1ab4ad` (docs) on `feat/durable-policy-workflow` (2026-12-14). Automated gates (`MODEL_MODE=scripted`): `pnpm build`, `pnpm check` (549 tests across 83 files, Biome 533 files, `depcruise` 531 modules / 1936 deps, `jscpd` 0 clones, `knip`, `domain:check --all`, `check-vocabulary` 497 files / 0 retired terms, `check-comments` 0 new comments), `pnpm replay` (8 cases, 0 failing steps), `pnpm faults` (F01–F18 identical to `milestone/02-logistics-domain`, F19–F22 pass on synthetic domain). Live runtime (`MODEL_MODE=scripted`, `OPEN_BROWSER=false`): native (`pnpm start`) and A2A (`pnpm start:a2a`) both print `http://localhost:4100` and `logistics: http://localhost:4180`; Scenes 1–8 in [demo-guide.md](demo-guide.md) executed end-to-end across Console UI and Logistics UI (`LOG-001`–`LOG-008`, `New order` `LOG-002-N1`, wrong-role / missing-evidence / `SAME_ACTOR` / `NOT_OPEN` refusals verbatim, `LOG-004` `OFF-FROST-0630` reroute and `r2` invalidation, `LOG-006` Stop/Restart, `:4180/api/does-not-exist` returning 404 JSON, `Transport: A2A` with 119 A2A tasks, zero browser/server errors) | Scripted mode only (`MODEL_MODE=live` not authorized); logistics has no open-judgement rules, so `RuleDetail` open-judgement rendering (rationale, citations, confidence, waiting reasons) is verified via `apps/web/src/rule-detail.test.ts` on `eval/runner/src/judgement/materials/cases/JDG-001..003.json` rather than live runtime (M4 insurance domain will supply live open-judgement runtime UI); slow, medium and fast playback animations were not separately timed in headless checks |
| M4 insurance domain (DP-14, DP-15) | Clean-context DP-14 run on `2026-12-15` (starting commit `99272ab`, DP-14 commit `592ee63`) produced `domains/insurance` passing `pnpm domain:check insurance` (4/4 cases: `CLM-001`–`CLM-004`, with `R04` open-judgement LLM rule) without reading `domains/logistics/` or modifying rule-core code. DP-15 resolved all 5 contract defects, fixed `policyCoverageCheck` demo-reset persistence, and verified `MODEL_MODE=scripted DOMAINS=insurance pnpm start` live on `http://localhost:4100` | Scripted mode only (`MODEL_MODE=live` not authorized); `domains/insurance/materials/*` awaits owner review and `pnpm materials:lock`; no insurance domain UI (spec §18.8) |

### M4 DP-14 run record and DP-15 triage

- **DP-14 Run (2026-12-15):** Isolated clean-context `flash` subagent (`Workspace: "branch"`), starting commit `99272ab`, produced commit `592ee63` (`19` files, `871` insertions) with zero edits to rule-core packages or `domains/logistics/`.
- **Files read by DP-14:** Only contract and guideline sources (`domains/AGENTS.md`, `packages/domain-contract/guide.md`, `packages/domain-contract/domain-contract.api.d.ts`, `packages/domain-contract/src/test-fixtures/minimal/**`, `GLOSSARY.md`, `docs/engineering.md`); confirmed no files under `domains/logistics/` were read.
- **`pnpm domain:check insurance` (4/4 exit 0):** `CLM-001` (`PASS=6 WAITING_HUMAN=1`), `CLM-002` (`PASS=4 FAIL=2 BLOCKED_DEPENDENCY=1`), `CLM-003` (`PASS=4 WAITING_HUMAN=2 BLOCKED_DEPENDENCY=1`), `CLM-004` (`PASS=2 FAIL=3 BLOCKED_DEPENDENCY=2`).
- **Contract defect triage (DP-15):**

| # | Defect surfaced in DP-14 | Resolution in DP-15 | Verification |
|---|---|---|---|
| 1 | `guide.md` line 290 stated evaluator returns `{ status, observed? }`, whereas `EvaluatorResult` / `LeafEvaluation` uses `observedValue?` | Updated `guide.md` `### code` to `{ status, observedValue? }` | `packages/domain-contract/src/guide.test.ts` (41 tests) |
| 2 | `guide.md` omitted `scriptedJudgements` / `OpenJudgement` JSON structure (`questionId === rule.ruleId`, `kind: 'open'`, `citations[].evidence` referencing `judgement.state` keys) | Documented exact JSON shapes in `guide.md` `### cases` and `### judgement` | `guide.test.ts` (line count <= 400) |
| 3 | `DomainDefinition<Case>` allows `Case = unknown` without documenting `BusinessCase` fields (`caseId`, `correlationId`, `caseRevision`, `entityVersions`) needed by `CaseRuntime` / `CaseOrchestrator` | Documented required `BusinessCase` fields in `guide.md` `### cases` | `guide.test.ts` |
| 4 | `guide.md` omitted exact JSON structures for `judgement.passWhen` (`{ "confidenceAtLeast": ... }`), `judgement.state`, and `humanGate.steps[].appliesWhen` (`{ "op": "feel", "expression": ... }`) | Documented exact JSON shapes in `guide.md` `### judgement` and `### humanGate` | `guide.test.ts` |
| 5 | `validateDomain` (`packages/domain-contract/src/validate-rule-pack.ts`) did not verify `rule.owner === evaluator.owner` for `code` rules | Added `EVALUATOR_OWNER_MISMATCH` check naming rule id, evaluator id, rule owner, and evaluator owner in `validate-rule-pack.ts` | Added regression test in `packages/domain-contract/src/validate-domain.test.ts` |
| 6 | Runtime follow-up: `policyCoverageCheck` seeded static tier limits in SQLite migration `100`, which `clearData()` wipes on initial startup `resetDemo()`, causing `R02` to return `UNKNOWN` under `pnpm start` | Moved static tier limits to an in-memory map in `domains/insurance/src/evaluators/policy-coverage-check.ts` and documented in `guide.md` `### evaluators` that migrations are for per-case state only | Verified live via `MODEL_MODE=scripted DOMAINS=insurance pnpm start` and `pnpm domain:check insurance` |

- **`DOMAINS=insurance` Console verification (`MODEL_MODE=scripted`, `OPEN_BROWSER=false`):**
  - Launcher started `intake` (`4101`), `assessment` (`4102`), and `settlement` (`4100`), printing `Console http://localhost:4100` with no domain UI port (`http://localhost:4180/` closed with `ECONNREFUSED`).
  - `GET /api/domain`: returned `domainId: "insurance"`, `coordinatorId: "settlement"`, `agentIds: ["intake", "assessment", "settlement"]`, and 0 logistics words.
  - `GET /api/cases`: returned `CLM-001` (`AWAITING_HUMAN`, waiting on `claimsAdjuster`), `CLM-002` (`ON_HOLD`), `CLM-003` (`ON_HOLD`, waiting on `claimsAdjuster`), `CLM-004` (`ON_HOLD`).
  - `GET /api/rules` & `GET /api/cases/CLM-001` / `GET /api/cases/CLM-003`: `R04` reports `judge: "llm"`, `question.kind: "open"`, `passWhen.confidenceAtLeast: "minJudgementConfidence"` (`0.75`); `CLM-001` `R04` is `PASS` (`confidence: 0.92`, `rationale`, `citations` referencing `policeReportSummary` and `repairShopNotes`); `CLM-003` `R04` is `WAITING_HUMAN` (`status: "UNCERTAIN"`, `confidence: 0.58`, `rationale`, `citations`, `humanChainId`) with open `APPROVAL` task for `claimsAdjuster`.

Technical review follows the source contracts, full post-baseline diff and state ownership in
these reports. Business review follows policy effects, repeated work, manual intervention and
measured effort. The reports state where evidence is scripted, live, draft or independently reviewed.

## Effort ledger

The ledger is closed: effort is no longer a measure, and only the split between rule-core code and
domain code and data is observed, never as a target (spec section 16). Entries below are history.

| Entry | Scope | Evidence | Human active minutes | Delivery/model cost |
|---|---|---|---|---|
| W1-01 | Verify refs/CI, inspect baseline, plan branch and protocol | Planning commit; remote refs and CI read back | Unmeasured | Delivery-agent usage unavailable; runtime model calls: 0 |
| W1-02 | Extend continuity runner, characterize failures and validate | Implementation checkpoint and reproducible manifest; includes failed attempts/repairs | Unmeasured | Delivery-agent usage unavailable; scripted runtime only |
| W2-01 | Offer variants, strategy control, checkpoint comparison, evidence and synchronized presenter script | Investigation checkpoint; 32 runs, including eight observed memory recovery failures | Unmeasured | Delivery-agent usage unavailable; runtime model calls: 0 |
| W1-03 | P2/P3 gate migration, isolated authoring CLI, validation/application rehearsal, repairs and presenter script | Gate-change checkpoint; 24 observations and two synthetic authoring rehearsals | Unmeasured | Delivery-agent usage unavailable; live model calls: 0; faux token reports are not billing |
| W1-04 | Owner-approved readability cleanup of P2/P3 and authoring orchestration | Same 24 observations and Markdown report as d520c01; explicit cases, mutation mapping and separate probes; no behavior/core change | Unmeasured | Delivery-agent usage unavailable; live model calls: 0 |
| W1-05 | Persist request allowance, freeze selected inputs and substitute real semantic answers into scripted controls | Three HTTP 200 Jev responses; same business branches; raw inputs/hashes/results in jev-probe-evidence.json; docs and presenter script synchronized | Unmeasured | 3 real Jev requests, 1,101 input / 120 output tokens; price and delivery-agent usage unknown; no NVIDIA |
| M2-prep-01 | Freeze three open-question cases, clean-context requirement, delivery-agent trials, provisional review and offline integrity checker | open-question-pilot.md and hashed input/result artifacts; conditional-action and provenance gaps retained | Unmeasured | 3 fresh delivery-agent trials; their tokens/price unknown; Jev/NVIDIA requests: 0 |
| M2-prep-02 | Exercise evidence-read and validated draft submission through existing Pi tool execution | Five integration checks with test-local adapters; no core or production domain changes; persistence and model decisions untested | Unmeasured | Delivery-agent usage unknown; runtime Jev/NVIDIA requests: 0 |
| M2-prep-03 | Add bounded logistics document-read/draft tools and an isolated authored control | Eight focused checks: Pi integration, current citations/content, scoped access and persistent duplicate/conflict handling; report command eval:evidence-draft | Unmeasured | Delivery-agent usage unknown; runtime Jev/NVIDIA requests: 0 |
| M2-prep-04 | Compare direct/Pi authored controls and resume two real process exits | Before-submit and after-write cuts: completed reads reused, retried submissions deduplicated, one identical review draft; instructions/schemas/attempts recorded | Unmeasured | Delivery-agent usage unknown; runtime Jev/NVIDIA requests: 0; scripted model steps are not billing |
| M2-prep-05 | Define fair reroute comparison and offline preparation manifest | Four existing offer conditions; first-valid primary baseline; input/source/plan hashes checked; model arm and review pending | Unmeasured | Delivery-agent usage unknown; runtime Jev/NVIDIA requests: 0 |
| M2-prep-06 | Verify selected Pi argument refusals and two-case evidence isolation | Malformed calls and unknown dispatch never execute; case arguments cannot redirect reads; colliding IDs preserve separate drafts | Unmeasured | Delivery-agent usage unknown; runtime Jev/NVIDIA requests: 0 |
| M2-contract-01 | Repair trusted draft metadata and refused-call audit coverage | Schema/storage regressions plus structured rejection callbacks and F09 outbox assertion | Unmeasured | Delivery-agent usage unknown; runtime model requests: 0 |
| M2-contract-02 | Verify provider substitution at the rule-evaluation boundary | Same fresh graph/facts for scripted and fake-transport Jev; shared guard rejects out-of-range and incompatible judgements; application configuration pending | Unmeasured | Delivery-agent usage unknown; real model requests: 0 |
| DOC-01 | Consolidate ownership, lifecycle, current handoff and experiment references | Historical studies archived; inventory/link gate added; frozen evidence unchanged | Unmeasured | Delivery-agent usage unknown; runtime model requests: 0 |

Later authoring comparisons append one entry per attempt: role, task, activation mode, start/end,
active human minutes (or null), prompt/model version, tokens (or null), proposal, review edits and
outcome. Freeze candidate and acceptance criteria before scoring. Match reviewer/tool conditions
for direct-edit and authoring paths. No savings can be calculated from this incomplete ledger.
