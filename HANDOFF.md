# Current delivery handoff

This file contains current continuation instructions only. Agreements are in [spec.md](harness/spec.md),
task status in [roadmap.md](harness/roadmap.md), the issues in the
[delivery plan](harness/delivery-plan.md) and evidence entries in
[workflow-progress.md](docs/workflow-progress.md).

## Continue here

1. Read the [delivery plan](harness/delivery-plan.md): its conventions, then the first epic and the
   issue you take. Then read [spec 18.8](harness/spec.md#188-console-ui-and-domain-ui-owner-decision-2026-12-11).
2. State: branch `feat/durable-policy-workflow` at `d1ab4ad` (code `f0480c1`); working tree was clean prior to DP-10 documentation updates. Commits after `b6899ac` are not pushed.
3. M1 and M2 are accepted and archived. Epic 1 (`DP-01` through `DP-10`) is complete and stopped at DP-10 for owner inspection and acceptance (code structure and live running Console UI on `http://localhost:4100` plus Logistics UI on `http://localhost:4180`) before creating `milestone/03-llm-judgement` or starting `DP-11`–`DP-20`.

## Next steps

1. **STOP GATE (DP-10):** Present M3 code structure, diff summary, and DP-08/DP-10 verification evidence ([workflow-progress.md](docs/workflow-progress.md)) to the owner for inspection and acceptance of `milestone/03-llm-judgement`.
2. After owner acceptance and archiving `milestone/03-llm-judgement`: proceed to `DP-11` and `DP-12` (before `DP-14`), and resolve the open owner decisions below before starting `DP-13` (M4 insurance domain), `DP-17`/`DP-18` (M5 cloud mapping), or `DP-20` (`ws` upgrade).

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
- `@durable-jev/agent-api` and `@durable-jev/agent-client` are devDependencies of `domains/logistics/ui` (matching `apps/web`).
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
