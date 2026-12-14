# Roadmap

Status: `[ ]` not started, `[~]` in progress, `[x]` done, `[-]` cancelled, folded or
replaced (reason in the row).

Every phase ends with something to demonstrate. The end of P2 gives an end-to-end slice.

## Current execution order

Use M1–M5 in [workflow-progress.md](../docs/workflow-progress.md) for milestone status and
[branch-strategy.md](../docs/branch-strategy.md) for archive scope/policy. P0–P9 and task IDs below
are stable delivery references; historical W labels identify evidence slices, not new milestones.

Baseline cleanup is complete. Current work is P9: the durable agent rule core and its industry
domains (direction in spec section 18). Optional cross-domain A2A follows the insurance
domain. Verification is in [verification-plan.md](../docs/verification-plan.md). Do not infer
whole-flow Pi integration or measured savings from completion marks. Live authorization belongs
to spec section 17, consumed requests to `jev-allowance.jsonl`.

## P0 Skeleton and technical spikes (PRD M0)

| Status | ID | Task | Done when | Depends on |
|---|---|---|---|---|
| [x] | T0.1 | Monorepo skeleton: pnpm workspace, tsconfig base, Biome, Vitest, `.gitignore`, `.env.example` | `pnpm install && pnpm build && pnpm test` pass on empty packages | |
| [x] | T0.2 | Root scripts `bootstrap/start/test` as placeholders; `README.md` points to `docs/getting-started.md` | The commands run | T0.1 |
| [x] | T0.3 | Spike pi-durable: a read-only tool and a write tool, recovery after killing the process; observe the replay policy, callers, requestId, restartLimit | The script reproduces it; findings in m0-findings | T0.1 |
| [x] | T0.4 | Spike A2A: Agent Card, sending a task, querying a task, input-required | A round trip between two processes works | T0.1 |
| [x] | T0.5 | Spike Jev: settle the TS client or HTTP interface; one Choice and one Noul | Real calls with a key; the interface shape recorded without one | T0.1 |
| [x] | T0.6 | Spike trace: traceparent propagation between two Express services | The downstream log carries the upstream traceId | T0.1 |
| [x] | T0.8 | Spike: Pi Durable carries a module-level flow (deterministic rule evaluation + waiting for a person + recovery after a kill) without an LLM choosing the next step | Feasible or clearly not, with findings in m0-findings and the design updated | T0.3 |
| [x] | T0.7 | `docs/archive/m0-findings.md` + pinned versions + design updated | Per dependency: version, feasibility, limits, effect on the design | T0.3–T0.6 |

## P1 Deterministic core

| Status | ID | Task | Done when | Depends on |
|---|---|---|---|---|
| [x] | T1.1 | `contracts`: ids, status enums, shipment, check, humanTask | Types and Zod schemas are exported | T0.1 |
| [x] | T1.2 | `rule-engine` expressions and combinators (design 5.3) | Combinator tests: UNKNOWN never becomes PASS through OR/NOT, an empty set is UNKNOWN | T1.1 |
| [x] | T1.3 | Validation: missing references, types, cycles, missing parameters, contradictions in the mixing matrix; applicability fields (destination, cargo category, customer) | F16 tests | T1.2 |
| [x] | T1.4 | Graph evaluation: scope expansion (cargoItem/leg), blockedBy, appliesWhen | One failing item stops the whole order (F17) | T1.2 |
| [x] | T1.5 | Fingerprints, invalidation propagation, incremental evaluation | Changing the vehicle invalidates only the expected set | T1.4 |
| [x] | T1.6 | `store`: SQLite connection, migrations, idempotent operations table, outbox | The same operationId run twice writes once | T0.1 |
| [x] | T1.7 | Human task state machine (a package shared by the modules): approve/reject/complete/expire/cancel/supersede, role checks, revision binding; approval chains of 2–3 roles (sequential/parallel, four eyes, conditional steps) | Unauthorised, expired and old-revision decisions have no effect (F11, F12); any rejection in a chain is FAIL, one person cannot sign two steps | T1.1 |

## P2 Slice: LOG-001 end to end

| Status | ID | Task | Done when | Depends on |
|---|---|---|---|---|
| [x] | T2.1 | `domains/logistics/materials` (originally `eval/materials`): policy parameters, rules.json with the rules LOG-001 needs | Passes validation | T1.3 |
| [x] | T2.2 | Mock data seed: carriers, vehicles, customer credit, the LOG-001 order | `demo:reset` loads it | T1.6 |
| [x] | T2.3 | `coordinator`: submit, evaluate, query checks, human tasks, release transaction (one process for the slice; human tasks move into the modules in T3.2) | The API runs LOG-001 | T1.4–T1.7, T2.1 |
| [x] | T2.4 | `service-kit` + `tools/launcher`: `pnpm start`, `pnpm demo:reset` | One command starts every process | T2.3 |
| [x] | T2.5 | Minimal `web`: case list, rule graph (shared graph component, design 9.1 inner view; status, blockedBy), human tasks by role, dispatch confirmation | LOG-001 is dispatched in the browser | T2.3 |
| [x] | T2.6 | `docs/getting-started.md` | A new environment can demo by following it | T2.4, T2.5 |

## P3 Full rules and business services

| Status | ID | Task | Done when | Depends on |
|---|---|---|---|---|
| [x] | T3.0 | Rule-authoring agent: `policy-v1.md` → rule graph configuration, structured expressions, Jev questions; outputs a diff for human review | It generates LOG-001's rules from the policy text, matching the hand-written T2.1 version | T1.3, T4.2 |
| [~] | T3.1 | Complete R09–R28, R33–R36 and the lookup tables (mixing matrix, hub capability) with the authoring agent, reviewed by a person | All 40 rules pass validation; generation and review time and the amount of human editing recorded | T2.1, T3.0 |
| [x] | T3.2 | Split out three Durable Jev Agents, cargo assurance, transport planning and commercial control (design 2), each owning its rule graph and human tasks, with a native HTTP task interface and `GET /agent/summary` | Each has its own SQLite; the launcher starts them | T2.4 |
| [~] | T3.2a | Peer collaboration between agents (with the T4.6 helper and T5.1 A2A): transport → commercial (R35 extra cost approval), transport → cargo (R28 candidate plan re-check), a carrier change telling cargo to invalidate the R13 approval chain | All three exchanges appear in LOG-004 (transport → commercial and transport → cargo appear through r2's propagation; the planner confirms in the transport agent) | T3.2 |
| [x] | T3.3 | The coordinator schedules branches in parallel; branches without a dependency go on while one waits for a person | The commercial branch finishes while compliance waits | T3.2 |
| [x] | T3.4 | Changes: a new vehicle, route or quote triggers invalidation, and the UI shows which change invalidated a result | LOG-004's invalidated set is as expected | T1.5, T3.3 |
| [x] | T3.5 | LOG-002–008 cases, event scripts, draft labels | The files are complete and marked `reviewStatus: draft` | T3.1 |
| [x] | T3.7 | Extension pack: `policy-v1.md` appendices (customer contract terms, destination import requirements modelled on the MPI IHS structure); the authoring agent generates 100–200 extension rules (`CUST-*`, `DEST-*`) under R27 and a new R41 (feeding R37); destinations and customers added to LOG-001–008; 20–30 screening samples (draft) | Extension rules pass validation; each order selects a few (appendices G/H: 108 extension rules + R41/R42/R43, validated and applied by the authoring tool; recorded as drafts, re-recorded with the real model in T7.0) | T3.0, T3.1 |
| [x] | T3.8 | Selecting applicable rules: Jev classifies the order (cargo category, destination requirement group) + an index fetches the rules; when unsure, select several or hand to a person | No missed rule on the screening samples; the UI shows "N not shown" (R42 multi-select classification by Jev + `RuleIndex` by destination, customer and commodity group; `pnpm screening` misses nothing on 26 samples (scripted answers; live in T7.0)) | T3.7, T4.2 |
| [x] | T3.6 | Replay runner (fixed-workflow baseline), asserting each stage | Stage assertions pass for all 8 demo orders | T3.5 |

## P4 Model adapters and the runtime harness

| Status | ID | Task | Done when | Depends on |
|---|---|---|---|---|
| [x] | T4.1 | `model-providers`: the SemanticJudge interface + ScriptedJudge | Replay is stable | T1.1 |
| [x] | T4.2 | JevJudge, StructuredOutputJudge (live mode) | With keys, both providers answer the same question | T0.5, T4.1 |
| [x] | T4.3 | Semantic rules R03, R10, R18, R27; observedValue kept apart from gateStatus | The semantic nodes of LOG-002 and LOG-003 are right | T4.1, T3.1 |
| [x] | T4.4 | `agent-harness`: interface, ToolRegistry, RunBudgetGuard, ContextAssembler | Budget and allow-list tests (implemented as: `DurableInvestigator` registers only read-only and idempotent-submit tools, a tool-call budget hook, `assembleInput` isolating the data) | T1.6 |
| [x] | T4.5 | InMemoryAgentRuntime + a scripted model | One investigation runs through (the scripted model runs directly on Pi Durable's in-memory store; no separate in-memory runtime) | T4.4 |
| [x] | T4.6 | The transport planning agent's investigation: find candidates, propose a reroute, submit the result | A reroute proposal for LOG-004, evaluated again after the planner confirms (three spare offers pre-checked against the rules; confirmed, it becomes r2) | T4.5, T3.4 |
| [x] | T4.7 | PiDurableAgentRuntime; extended to module-level flows as T0.8 found | The same investigation, and the same module waiting for a person, recover after a kill (a recovery test reopening the store in one process; killing processes is in the fault runner) | T0.8, T4.5 |
| [x] | T4.8 | `docs/runtime-controls.md`: each control linked to its evidence | Every row has a test or fault scenario | T4.4–T4.7 |

## P5 A2A, persistence and faults

| Status | ID | Task | Done when | Depends on |
|---|---|---|---|---|
| [x] | T5.1 | `a2a-adapter`: Agent Card, business task ↔ A2A Task map, a new linked task after a terminal state | Capability discovery and task queries (`agent-transport/src/a2a`: the Agent Card lists 5 business skills, one A2A Task per call; a retry with the same requestKey returns the first task's result; event pull and reset stay on the native operations interface) | T0.4, T3.2 |
| [x] | T5.2 | The coordinator switches between native and A2A calls | No business code changes on a switch (H4) (`pnpm start:a2a`; browser e2e of LOG-001 and LOG-004 give the same results in both modes) | T5.1 |
| [x] | T5.2a | Destination compliance agent: a fifth agent from the agent template, discovered through its Agent Card, with one more dependency on R40 | No code change in the other four agents; scripted as the extension demo (rule data + one launcher setting; the agent set follows from the rule owners; the overview shows the fifth agent) | T3.7, T5.1 |
| [x] | T5.3 | Fault runner: F01–F10 | `pnpm faults` writes a report (F01–F03 exit for real (137) in a child process and recover from the same file; F06 does not apply, as the console polls snapshots) | T4.7, T5.2 |
| [x] | T5.4 | F11–F18 | As above (F11–F18 in the same runner, all pass) | T5.3 |
| [x] | T5.5 | Demo controls in the web (remainder folded into T9.6): kill and restart services, inject timeouts, repeat submissions | LOG-006 can be shown in the browser (Console UI fault injection verified in browser on LOG-006; F01–F03 exit for real (137) in a child process and recover from the same file; F06 does not apply, as the console polls snapshots) | T5.3 |

## P6 Observability and the console

| Status | ID | Task | Done when | Depends on |
|---|---|---|---|---|
| [x] | T6.1 | Event schema, each service's outbox, the collector | Events reach the observation store | T1.6 |
| [ ] | T6.2 | Trace propagation; a new trace after restart linked with a span link | Old and new traces of one case can be joined | T0.6, T6.1 |
| [~] | T6.3 | Console: case list, timeline, call tree, judgement details, recovery details | From a rule node to its Jev span / A2A Task / human evidence | T6.2 |
| [~] | T6.3a | Overview: agent-level graph (design 9.1), node cards with basics, A2A relations with a live overlay; a click opens the agent's own rule graph | The 5 agents' states on one screen; with a case selected, its A2A exchanges | T6.3, T5.2a |
| [ ] | T6.4 | SSE + snapshot cursor catch-up | A dropped connection and a refresh lose no events | T6.3 |

## P7 Benchmarks and conclusions

| Status | ID | Task | Done when | Depends on |
|---|---|---|---|---|
| [x] | T7.0 | Switch to live tuning: once the whole chain runs scripted, tune Jev's question wording, label descriptions, thresholds and the authoring agent's prompt on the development set; record measures before and after; the blind set takes no part | A tuning record; questions and threshold versions frozen before the blind test (3 rounds, see `docs/archive/tuning-log.md`; CUST-MEDI-5 became a human step, live replay 8/8, screening misses nothing; the blind set is not built) | T3.6, T4.3, T3.8 |
| [-] | T7.1 | B1 Jev vs structured-output performance | Cancelled (spec §18.1) | T4.2 |
| [-] | T7.2 | B2 fixed workflow vs investigation | Cancelled (spec §18.1); W2 controls stay archived | T3.6, T4.6 |
| [x] | T7.3 | B3 in-memory vs Pi Durable | Recovery success rate, repeated side effects (F01–F03 exit for real (137) in a child process and recover from the same file; F06 does not apply, as the console polls snapshots) | T5.3 |
| [-] | T7.4 | B4 native vs A2A performance | Cancelled (spec §18.1); parity stays under T5.2 and T9.2 | T5.2 |
| [-] | T7.6 | B7 Durable Jev Agent cost measures | Cancelled (spec §18.1) | T3.1, T4.3, T8.4 |
| [x] | T7.7 | `docs/agent-architecture.md` (for a technical CEO) | Each section links to implementation and evidence (written on scripted evidence first; live measures added when available) | T5.2a, T6.3a |
| [~] | T7.5 | `docs/demo-guide.md`, `docs/report.md`: H1–H5 and the agent conclusions, component recommendations | Every hypothesis has evidence (`docs/demo-guide.md` written; `docs/report.md` waits for reviewed primary capability evidence) | T9.2, T9.3, T9.4, T9.5, T9.7b |
| [x] | T7.8 | Record the existing reuse boundary before generalization; reproducible schema probes and source hashes | `pnpm eval:portability` records fixed owners/scopes/roles/invalidation dimensions and discarded applicability keys; source audit and limits in `docs/archive/evaluation-plan.md` (not migration or execution evidence) | T7.7 |
| [-] | T7.9 | Logistics authoring comparison and cost records | Cancelled (spec §18.1); evidence stays in `docs/archive/` | T7.8 |

## P8 Baseline cleanup and domain experiments

Keep implementation slices small and preserve the current folder structure and code patterns.

| Status | ID | Task | Done when | Depends on |
|---|---|---|---|---|
| [x] | T8.0 | Preserve the runnable demo remotely | Backup branch and annotated tag resolve to `0265a05`; checks, replay, faults and browser checks passed; restore steps in `docs/demo-checkpoint.md` | |
| [x] | T8.1 | Align the handoff, scope, measurement boundary and working-branch plan | Decisions are committed on `baseline-cleanup-plan`, with backup refs and shelved-work warning | T8.0 |
| [x] | T8.2 | Extract the smallest shared rule/fact contracts | Domain-owned vocabulary, constraints, facts and classifier configuration; legacy materials and scope keys preserved; generic record contract and logistics regression tests pass | T8.1 |
| [x] | T8.3 | Align agent runtime, durable ownership and A2A boundaries | Domain-validated CaseStore/CaseRuntime and native/A2A payloads; explicit SQLite/Pi/domain/transport ownership in `docs/baseline.md`; legacy stores resume; no new engine or package | T8.2 |
| [x] | T8.4 | Freeze the experimental baseline | Original freeze `baseline-2026-10-24` remains at `25c7dbb`; current recovery `baseline-2026-10-24-r2` / `backup/baseline-2026-10-24-r2` aligns documentation only. Source/material baseline and cost boundary are unchanged. 157 tests, zero clones, replay/faults and native/A2A/browser regressions pass | T8.3 |
| [-] | T8.5 | Logistics policy/engine contract and replacement check | Folded into T9.2 | T8.4 |
| [-] | T8.6 | Motor-insurance claims experiment | Replaced by T9.4 | T8.5, T8.8 |
| [ ] | T8.7 | Optional logistics vehicle-insurance collaboration over A2A | A bounded cross-domain task uses the same agent contracts without merging the two business models; domains stay self-contained and meet only through A2A | T9.4 |
| [-] | T8.8 | Configurable judges and A2A operation/configuration check | Folded into T9.1 (judge, ports) and T9.3 (LLM judge) | T8.4 |
| [-] | T8.9 | Independent validation of engine capabilities | Cancelled (spec §18.1) | T8.5, T8.8 |

Pre-baseline cleanup is preparation. The frozen baseline refs stay as they are.

Existing open work stays relevant: T3.2a distinguishes actual agent decisions from fixed
orchestration. T7.5 synthesizes demonstrated behavior. Recheck the actual Pi Durable coverage
behind T4.7/T7.3 instead of silently extending their historical completion claims. T6.2/T6.3/T6.3a
should expose evidence needed by the demo; T5.5 and T6.4 are lower priority unless that evidence
needs them. Do not expand the console or build SSE merely to close every old roadmap row.

## P9 Durable agent rule core and domains

Direction and constraints are in spec section 18, vocabulary in [GLOSSARY.md](../GLOSSARY.md),
checks in [verification-plan.md](../docs/verification-plan.md). Each task ends in one archive
branch named in [branch-strategy.md](../docs/branch-strategy.md). Folder structure, boundary
rules and naming conventions are part of the task scope below.

| Status | ID | Task | Done when | Depends on |
|---|---|---|---|---|
| [x] | T9.1 | M1 domain contract: new package `domain-contract` (`@durable-jev/domain-contract`: `defineDomain`, `defineEvaluator`, `defineTool`, `validateDomain`, typed contract) with `guide.md` (at most 400 lines), `domains/AGENTS.md` (at most 20 lines), `pnpm domain:check <id>`, a generated API snapshot and drift tests (snapshot, guide coverage of every extension point and evaluation kind, `validateDomain` fed seeded invalid domains); a vocabulary check in `pnpm check`; ports (persistence, durable execution, judge, transport, identity); renames `SemanticJudge` → `Judge`, `semantic` → `judgement`, `decisionTable` → `lookupTable`, rule field `evaluator` → `evaluation`; generic names for logistics-worded case storage (`shipment_json`, `dispatched_at` → completion); the published API contract the console depends on instead of rule-core packages (`apps/web` imports no rule-core package; domain presentation is declared data); dependency-cruiser boundary rules; A2A Agent Card and `GET /agent/summary` report domain, domain version, rule packs and evaluation kinds | Drift and vocabulary checks pass; seeded invalid domains are reported exactly (contract type, rule id, valid values); boundary rules hold; judge and transport substitution with validated outputs and failures keep the folded T8.8 evidence | T8.4 |
| [x] | T9.2 | M2 logistics domain: move `packages/logistics` and `eval/materials` into `domains/logistics` (`@durable-jev/domain-logistics`; `src/evaluators/<id>.ts`, `src/tools/<id>.ts`, `src/investigations/<id>.ts`, `materials/`), moving materials without content edits; move its glossary from `packages/logistics/GLOSSARY.md` and extend `docs:check` to `domains/*/GLOSSARY.md`; move agent assembly, completion (`dispatchCase` becomes the rule core's completion), case status, revision and the investigation lifecycle into the rule core, with logistics declaring its completion, status labels and reroute investigation ([spec 18.6](spec.md#186-what-the-rule-core-owns-owner-decision-2026-12-07)); logistics tools become `defineTool` declarations with kebab-case ids (the role `dispatcher` and the state `dispatched` stay as logistics words) and the case type `Shipment` → `Order`; move logistics presentation (order form, summary fields, labels) into declarations of the domain; the owner updates the materials lock, `.claude/settings.json` deny paths and `CODEOWNERS` | Replay 8/8, faults F01–F18, native/A2A and browser behavior unchanged (folded T8.5: logistics behavior and both activation modes); the rule core has no logistics import; `pnpm domain:check logistics` passes | T9.1 |
| [~] | T9.3 | M3 LLM judgement: LLM judge and judge capability declaration; rule status, rationale, citations and confidence; uncertain answers wait for a human decision, malformed output becomes ERROR; uses the existing provider stack | Scripted tests and fault cases pass; no real model calls without the owner's separate authorization (spec section 17) (DP-01–DP-10 scripted, fault, open-judgement rendering tests, and native/A2A browser verification complete; awaiting owner M3 acceptance) | T9.1 |
| [ ] | T9.4 | M4 insurance domain: `domains/insurance` (`@durable-jev/domain-insurance`, same shape as logistics, its own glossary and case prefix) built on the domain contract, replacing T8.6 | The AI-nativeness acceptance test in [verification-plan.md](../docs/verification-plan.md) passes; rule-core changes it needed are recorded as domain-contract defects; `pnpm domain:check insurance` passes | T9.2, T9.3, T9.6, T9.8 |
| [ ] | T9.5 | M5 cloud mapping: `docs/cloud-mapping.md` mapping every component to AWS and Azure, the console UI, each domain UI and fault injection included (many-to-many, vendor-managed services preferred, custom parts marked, each service's status with source and verification date, design changes a migration forces) and `infra/terraform/{aws,azure}` capability modules with pinned providers; research evidence exists in `docs/research/` (herdr.md, aws-durable-agent.md, azure-durable-agent.md) | Every component mapped with sources; `terraform validate` passes; nothing is applied; unverified resources are marked | T9.1 |
| [~] | T9.6 | Console UI and logistics domain UI ([spec 18.8](spec.md#188-console-ui-and-domain-ui-owner-decision-2026-12-11)): move every business operation (case entry, human task decisions, proposal confirmation, completion, simulated business events) and the role menu out of the console UI into `domains/logistics/ui` (`@durable-jev/domain-logistics-ui`), a themed SaaS-like front end built with UI SDK and the shadcn design system, where a person signs in as a logistics role and sees that role's tasks; a self-explaining layout (`src/roles/<role-id>/`, `src/tasks/<rule-id>.tsx`, `ui/AGENTS.md`); the console UI keeps transparency and demo controls, and fault injection belongs to no role (logistics drops `technicalEvaluator` and its demo operator; the domain contract drops `presentation.serviceControlRoles`, with the API snapshot and wire schema; then the glossary's Fault injection entry adds technical evaluator and service control role to its avoided terms); shared client code lives in one package, not copied; the launcher prints the console UI address and one address per domain UI, organized per domain; refusal messages read naturally instead of inserting role labels verbatim; the console UI's fault injection completes T5.5; `design.md`, `getting-started.md` and `demo-guide.md` follow | `pnpm start` prints both addresses; a test shows the console UI offers no business operation; LOG-001 reaches completion through the domain UI, with wrong-role, missing-evidence and repeated decisions showing the services' refusals; each domain-UI action appears in the console UI; replay 8/8, faults F01–F18 and native/A2A behavior unchanged; boundary rules keep both UIs off rule-core packages; a test matches role folders and task files to declared roles and human-gate rules (scripted, fault, and native/A2A browser verification complete across Console UI 4100 and Logistics UI 4180; awaiting owner M3 acceptance) | T9.3 work package 4 |
| [ ] | T9.7a | Formal verification design, reviewed by the owner: the state machines modelled (case, rule outcome, human task and approval chain, revision, investigation proposal, completion) and what is abstracted (rule content, domain data, LLM answers as a nondeterministic PASS/FAIL/UNCERTAIN/malformed source); each INTENT constraint predicate as an invariant or a liveness property with its fairness assumptions, crashes and retries modelled; model bounds and why they suffice; how recorded runs (replay, faults F01–F18) are checked against the model and what recording that needs (deciding whether T6.2 is needed); the tool compared (TLA+/TLC, Apalache, Alloy, P or others: expressiveness, trace checking, install, CI); how the result is shown to the audience; what is out of scope | `docs/formal-verification-design.md` registered in `harness/README.md`; the owner approves it and its decisions go into a new spec section; any install waits for the owner | Spec 18.7 |
| [ ] | T9.7b | M6 formal verification: implement the approved design | The model checker explores every reachable state within the approved bounds and every INTENT constraint holds; recorded runs of the code conform to the model; the check runs from one `pnpm` command; `design.md` describes what was built | T9.7a, T9.3 |
| [ ] | T9.8 | Contract cleanup before M4: rename the rule engine's `mixing` / `mixingMatrix` to the contract's lookup-table words; `agent-core` tests `agent-summary.test.ts` and `rule-pack.test.ts` use a synthetic domain fixture instead of logistics materials by path | No rule-engine name disagrees with the contract; no rule-core test reads a domain's materials; replay, faults and `domain:check` unchanged | T9.3 |

Optional after T9.4: T8.7, logistics–insurance collaboration over A2A.

Order:

1. M3 work package 4.
2. T9.6, part of the M3 archive; T9.7a may run alongside, since spec 18.7 fixes the M3 states.
3. M3 work package 5, then M3 acceptance and archive. Work package 5 follows T9.6 so the
   rationale and citations of an uncertain judgement are placed once in each UI.
4. T9.8, so the M4 acceptance agent reads a settled contract; T9.6 also changes the contract.
5. T9.4 (M4) and T9.7b (M6) in parallel.
6. T9.5 (M5) once T9.6 has fixed the components; it may start earlier than 5.
7. T7.5 after M4, M5 and M6.
