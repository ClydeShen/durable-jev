# Current delivery handoff

This file contains current continuation instructions only. Agreements are in [spec.md](harness/spec.md),
task status in [roadmap.md](harness/roadmap.md), and evidence entries in
[workflow-progress.md](docs/workflow-progress.md).

## Continue here

Use the active work branch defined in [branch-strategy.md](docs/branch-strategy.md).
The direction is [spec.md, section 18](harness/spec.md#18-direction-durable-agent-rule-core-and-domains-owner-accepted-2026-12-07).
M1 (T9.1) and M2 (T9.2) are accepted and archived (`milestone/01-domain-contract`,
`milestone/02-logistics-domain`). M3 (T9.3), LLM judgement, is in progress: work packages 1-4
are committed; next is T9.6 (console UI and logistics domain UI), then work package 5. Check
`git status -sb` for unpushed commits; pushing needs the owner.

## Series goal

Deliver roadmap phase P9, M2 to M6, in the order the [roadmap](harness/roadmap.md#p9-durable-agent-rule-core-and-domains) gives, one work package after another, stopping only at the points
below. Each milestone's acceptance is its roadmap row; [spec 18](harness/spec.md#18-direction-durable-agent-rule-core-and-domains-owner-accepted-2026-12-07)
owns the direction.

Working method:

- The orchestrating agent plans, briefs executor agents and accepts their work only after reading
  the diff and re-running the checks itself. Every commit passes `pnpm typecheck` on its own.
- Runtime evidence means the running console was driven, not only scripted checks: compare against
  the previous milestone archive in native and A2A transports, with `MODEL_MODE=scripted` set in
  the shell (the local `.env` may select live mode).
- At every stage close, remove finished worktrees, their branches and leftover folders.

Stop and ask the owner before: pushing; accepting or archiving a milestone; changing protected
files; any live model request, software install or spending; a scope or design choice the plan
does not settle.

## M3 plan

M3 (roadmap T9.3) follows [spec 18.7](harness/spec.md#187-llm-judgement-owner-decision-2026-12-08). Work
packages, each accepted only after the orchestrator's own checks. Packages 1-4 are done; continue
with T9.6, then 5.

1. Done. Rule contract: the optional `judge` field, the `open` question with `confidenceAtLeast` and
   `whenUncertain`, their validation, `validateDomain` checks against `declaredJudges`, the wire
   schema and the guide.
2. Done. Judges: every judge declares its capabilities; the scripted judge answers `open` questions; a
   new LLM judge on the existing provider stack, refused outside live mode; the domain supplies
   the description a model sees. `LlmJudge` is used only by the owner-run `live-check.ts` and is
   not exported from the package index; export it again when an agent wires it in live mode,
   which needs the owner's separate authorization.
3. Done. Rule core: judge selection per rule (`judges` option; scripted mode maps every judge
   name to the scripted judge through `offlineJudges`, live mode provides only `jev`), the
   capability check at assembly, validation of open answers (status, rationale, citations,
   confidence) and the human task for uncertain answers.
   A `WAITING_HUMAN` outcome is not reused; the evaluator reuses the stored open answer from
   `LeafInput.previous` while the inputs are unchanged, so the judge is not asked again.
4. Done. Evidence: fault scenarios F19-F22 and the synthetic domain in `eval/runner/src/judgement`,
   checked by the `domain-check` tests; `domain:check` provides the offline judges.
Between 4 and 5: roadmap T9.6, console UI and logistics domain UI (spec 18.8).
5. Console: rationale and citations in the rule details; docs, demo report scene and evidence.

## Carried from M2

M2 evidence is in [workflow-progress.md](docs/workflow-progress.md); decisions in
[spec 18.5 and 18.6](harness/spec.md#186-what-the-rule-core-owns-owner-decision-2026-12-07).

Owner action: review the `.claude/settings.json` deny rules in the working tree
([R-0003](harness/registry.md#r-0003-protected-materials-for-agents)), including whether `rules.json` stays denied.

Open items:

- The rule engine still names the lookup table `mixing` / `mixingMatrix`; the contract calls its
  categories `lookupTableCategories` (T9.8).
- R29 keeps its material reference through `materialRefs` (spec 18.4).
- The investigation desk has no direct test with a synthetic domain; replay and faults cover it.
- `agent-core` tests `agent-summary.test.ts` and `rule-pack.test.ts` read the logistics materials
  by path; a synthetic domain fixture would remove that (T9.8).
- The launcher and the coordinator accept exactly one domain (T9.6 organizes the launcher per domain).
- Refusal messages insert role labels verbatim ("only Transport planner can decide on a proposal")
  (T9.6).

## Execution constraints

- Live-model authorization is in [spec.md, section 17](harness/spec.md#17-bounded-live-jev-authorization-2026-10-24).
  Read the authoritative `jev-allowance.jsonl` before any live request. NVIDIA requires separate
  authorization. Do not restore an old journal to refund requests.
- Materials, their lock and `prd.md` retain owner-consent restrictions; installed delivery skills
  are use-only ([AGENTS.md](AGENTS.md)). Verification self-check: AGENTS.md.
- The pre-push gate ([engineering.md](docs/engineering.md#when-checks-run)) must pass. Inspect the
  running demo for changes affecting its behavior or appearance.
- Small steps use commits. Milestone archives require acceptance and synchronized evidence,
  handoff and presenter script; do not create per-step backup branches.

## Recovery cautions

Reference identities and retired-branch mappings: [branch-strategy.md](docs/branch-strategy.md).
Restoration: [baseline.md](docs/baseline.md), [demo-checkpoint.md](docs/demo-checkpoint.md).
Do not resume baseline cleanup.

## UI constraint

Preserve the current graph layout and navigation contract in [design.md](harness/design.md).
