# Current delivery handoff

This file contains current continuation instructions only. Agreements are in [spec.md](harness/spec.md),
task status in [roadmap.md](harness/roadmap.md), the issues in the
[delivery plan](harness/delivery-plan.md) and evidence entries in
[workflow-progress.md](docs/workflow-progress.md).

## Continue here

1. Read the [delivery plan](harness/delivery-plan.md): its conventions, then the first epic and the
   issue you take. Then read [spec 18.8](harness/spec.md#188-console-ui-and-domain-ui-owner-decision-2026-12-11).
2. State: branch `feat/durable-policy-workflow`; the parent of the handoff commit is `10a7775`; the
   working tree is clean after it; there is one worktree. The commits after `b6899ac` are not pushed.
3. M1 and M2 are accepted and archived. M3 (T9.3) is in progress: work packages 1-4 are done, with
   fault scenarios F19-F22. Of T9.6, fault injection without a role is done, and
   `domains/logistics/ui` is a buildable shell with the approved UI dependencies installed.

## Next steps

1. DP-01 (shared client package) and DP-03 (domain UI address and launcher), in parallel.
2. DP-02 (the contract for parallel work). It decides slots, types and file ownership, so review it
   closely: DP-04, DP-05 and DP-06 start from it.
3. DP-04, DP-05 and DP-06 in parallel; DP-09 may run beside them.
4. DP-07, merged only after the logistics UI can complete LOG-001; then DP-08 and DP-10.
5. Stop at DP-10: the owner accepts and archives M3.

DP-11, DP-12 and DP-16 have no hard dependency and can fill a free executor. DP-11 changes
`labels.ts` and `App.tsx`, so run it after DP-01.

## Working mode

- The orchestrating agent plans, briefs executors and accepts their work only after reading the
  diff and running the checks again. Executors are Sonnet subagents, Haiku for small tasks; they
  do not commit.
- Parallel executors each use their own worktree and write scope. Remove the worktree and its
  branch right after the merge.
- Separate hard dependencies from suggested order. Fix the contract before parallel work starts.
- After each accepted issue, update its status in the delivery plan (table, order table, diagram,
  status paragraph) in the same commit as the work or the next one.
- Every commit passes `pnpm check`. Prove a new check or scenario by breaking the behavior once.
- Runtime evidence means the running UI was driven, with `MODEL_MODE=scripted` set in the shell
  (the local `.env` may select live mode), in native and A2A transports.

## Owner decisions

Decided on 2026-12-14: the UI dependencies of spec 18.8 may be installed (done); the plan lives in
the repository, not in GitHub issues; work may run in parallel.

Open; ask before the issue that needs it:

| Decision | Needed by | Recommendation |
|---|---|---|
| Raise the indirect dependency `ws` to 8.23.0 or later: `pnpm security` fails on it, so CI fails | DP-20, before a push | Agree |
| Write access to `domains/insurance/materials` while the domain is written, then the lock | DP-13 | Open only that folder |
| Install Terraform; run only `init` and `validate` | DP-17, DP-18 | Agree |
| Roadmap: T9.4 no longer depends on all of T9.6, T9.8 no longer on T9.3 | Roadmap edit | Agree |
| Review of the `.claude/settings.json` deny rules ([R-0003](harness/registry.md#r-0003-protected-materials-for-agents)), including whether `rules.json` stays denied | M4 | Decide with DP-13 |
| Review of four vocabulary exceptions in `lint/vocabulary.json` for the removed role (`1e8c257`) | Diff review | Keep |

Always ask before: pushing; accepting or archiving a milestone; changing protected files; any live
model request, software install or spending; a scope or design choice the plan does not settle.

## Findings to keep

- `LlmJudge` is used only by the owner-run `live-check.ts` and is not exported. Export it again when
  an agent wires it in live mode, which needs separate authorization.
- `@ui-sdk/core/web.css` is left out on purpose: its own tokens compete with the shadcn variables.
- `@durable-jev/agent-api` is not yet a dependency of the logistics UI; knip rejects it until used.
- A commit scope is a workspace folder name or a cross-cutting area in `commitlint.config.mjs`;
  the logistics UI uses `logistics`.
- R29 keeps its material reference through `materialRefs` (spec 18.4).
- The investigation desk has no direct test with a synthetic domain; replay and faults cover it.
- The launcher and the coordinator accept exactly one domain.

## Execution constraints

- Live-model authorization is in [spec.md, section 17](harness/spec.md#17-bounded-live-jev-authorization-2026-10-24).
  Read the authoritative `jev-allowance.jsonl` before any live request. NVIDIA requires separate
  authorization. Do not restore an old journal to refund requests.
- Materials, their lock and `prd.md` retain owner-consent restrictions; installed delivery skills
  are use-only ([AGENTS.md](AGENTS.md)).
- The pre-push gate ([engineering.md](docs/engineering.md#when-checks-run)) must pass. Milestone
  archives require acceptance and synchronized evidence, handoff and presenter script.

## Recovery and UI constraints

Reference identities and retired-branch mappings: [branch-strategy.md](docs/branch-strategy.md).
Restoration: [baseline.md](docs/baseline.md), [demo-checkpoint.md](docs/demo-checkpoint.md).
Do not resume baseline cleanup. Preserve the console's graph layout and navigation contract in
[design.md](harness/design.md).
