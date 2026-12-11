# Branch and milestone strategy

Owner-approved consolidation, 2026-10-25. This policy supersedes the earlier practice of creating
a tag and backup branch for every experiment slice. Historical evidence and commits stay intact.

## Working and reference branches

| Branch | Purpose | Policy |
|---|---|---|
| `feat/durable-policy-workflow` | The only active experiment branch | Continue all six milestones here; use small commits for intermediate progress |
| `main` | Integration mainline | Not necessarily the latest experiment; PR and merge require owner direction |
| `backup/demo-2026-10-24` | Original runnable demo, `0265a05` | Frozen historical reference |
| `backup/baseline-2026-10-24-r2` | Official documented baseline, `57373a8` | Frozen comparison and recovery reference |

Do not rename the two historical reference branches just for naming symmetry. Their existing
tags and documented identities remain valid. The original baseline `25c7dbb` remains recoverable
through tag `baseline-2026-10-24`; r2 is the single normal baseline entry point.

## Six numbered milestone archives

| Branch to create only after acceptance | Scope | Acceptance boundary |
|---|---|---|
| `milestone/01-domain-contract` | Domain contract, `validateDomain`, ports, vocabulary check, published API contract | Drift and vocabulary checks pass; seeded invalid domains reported exactly; boundary rules hold |
| `milestone/02-logistics-domain` | Logistics moved into `domains/logistics` | Replay 8/8, faults F01–F18, native/A2A and browser behavior unchanged; the rule core has no logistics import |
| `milestone/03-llm-judgement` | LLM judge and judge capability declaration; console UI and logistics domain UI (T9.6) | Scripted tests and fault cases pass; no real model calls without authorization |
| `milestone/04-insurance-domain` | Second domain on the domain contract | The AI-nativeness acceptance test passes; rule-core changes recorded as contract defects |
| `milestone/05-cloud-mapping` | `docs/cloud-mapping.md` and `infra/terraform` | Every component mapped with sources; `terraform validate` passes |
| `milestone/06-formal-verification` | Formal verification design and model (T9.7a, T9.7b) | Every reachable state within the approved bounds checked, every INTENT constraint holds; recorded runs conform to the model |

Tasks and dependencies are in [roadmap.md](../harness/roadmap.md) (P9); checks are in
[verification-plan.md](verification-plan.md). Current acceptance status is maintained in
[workflow-progress.md](workflow-progress.md).
Completion requires the agreed evidence, passing checks,
synchronized handoff and demo script, and owner confirmation. Create one frozen branch per
completed milestone from the accepted commit; never develop on or move it. Do not pre-create
empty branches. Optional logistics–insurance A2A collaboration is a bonus, not a seventh
required milestone.

Small steps use commits and progress notes, not new branches or tags. All milestones share the
working branch; the numbered names classify accepted snapshots, not parallel workstreams.
Scope and priorities are defined in spec sections 9 and 18. Live authorization is in
spec section 17; consumed Jev reservations are in
`harness/jev-allowance.jsonl`. Restoring code never refunds requests.

## Consolidated historical snapshots

The following remote tags preserve the exact tips of the retired redundant branches. Tags are
not moved or deleted; no source history is rewritten.

| Retired branch | Retained tag | Commit |
|---|---|---|
| `backup/baseline-2026-10-24` | `baseline-2026-10-24` | `25c7dbb` |
| `baseline-cleanup-plan` | `baseline-2026-10-24-r2` | `57373a8` |
| `backup/workflow-plan-2026-10-24` | `workflow-plan-2026-10-24` | `31ae95b` |
| `backup/workflow-policy-continuity-2026-10-24` | `workflow-policy-continuity-2026-10-24` | `160dc02` |
| `backup/workflow-investigation-controls-2026-10-24` | `workflow-investigation-controls-2026-10-24` | `59caea6` |
| `backup/workflow-gate-changes-2026-10-24` | `workflow-gate-changes-2026-10-24` | `d520c01` |
| `backup/workflow-readability-2026-10-24` | `workflow-readability-2026-10-24` | `0398265` |
| `backup/workflow-live-semantic-probe-2026-10-24` | `workflow-live-semantic-probe-2026-10-24` | `99c5273` |

Older evidence documents mention matching backup branches as a historical record. Use the
retained tag instead. A separate recovery checkout can be made with
`git worktree add --detach <new-directory> <tag>`; do not run live experiments from its old journal.

Unrelated remote branches `ClydeShen-patch-1`, `ClydeShen-patch-2`, `claude/happy-wright-ear6xc`,
`claude/new-session-nqth0v`, `claude/wizardly-hopper-akkoyq` and `codex/install-ui-ux-pro-max`
remain untouched pending separate PR/unique-commit review. Local `work` and
`backup/pr17-before-ci-fix` also remain untouched. Their presence does not designate active work.

Earlier W1/W2 labels remain evidence-slice identifiers under the former M1/M2 plan (logistics
policy and durable workflow), which `milestone/01-logistics-policy`, `milestone/02-durable-workflow`,
`milestone/03-blind-evaluation` and `milestone/04-insurance-migration` named; none of those
branches were created, and the five milestones above replace them. Use M1–M5 for current
milestone status, not the historical W numbering.
