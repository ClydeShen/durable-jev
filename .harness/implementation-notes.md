# Current delivery handoff

This file contains current continuation instructions only. Agreements are in [spec.md](spec.md),
task status in [roadmap.md](roadmap.md), and evidence entries in
[workflow-progress.md](../docs/workflow-progress.md). Superseded instructions and implementation
history remain in Git.

## Continue here

Use the active work branch defined in [branch-strategy.md](../docs/branch-strategy.md).
The direction is [spec.md, section 18](spec.md#18-direction-durable-agent-rule-core-and-domains-owner-accepted-2026-12-07):
a durable rule core with industry domains. Milestone M1 (roadmap T9.1) is accepted and archived as
`milestone/01-domain-contract`. M2 (T9.2), the logistics domain, is accepted and
archived as `milestone/02-logistics-domain`. Next is M3 (T9.3), LLM judgement.

## Series goal

Deliver roadmap phase P9, M2 to M5, one work package after another, stopping only at the points
below. Each milestone's acceptance is its roadmap row; [spec 18](spec.md#18-direction-durable-agent-rule-core-and-domains-owner-accepted-2026-12-07)
owns the direction. Choose code, rule data or LLM by stability, determinism and testability,
never to reduce code.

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

M3 (roadmap T9.3) follows [spec 18.7](spec.md#187-llm-judgement-owner-decision-2026-12-08). Work
packages, each accepted only after the orchestrator's own checks:

1. Rule contract: the optional `judge` field, the `open` question with `confidenceAtLeast` and
   `whenUncertain`, their validation, `validateDomain` checks against `declaredJudges`, the wire
   schema and the guide.
2. Judges: every judge declares its capabilities; the scripted judge answers `open` questions; a
   new LLM judge on the existing provider stack, refused outside live mode; the domain supplies
   the description a model sees.
3. Rule core: judge selection per rule, the capability check at assembly, validation of open
   answers (status, rationale, citations, confidence) and the human task for uncertain answers.
4. Evidence: fault scenarios (uncertain answer waits and a decision settles it, malformed output,
   invalid citation, changed inputs ask again) and a synthetic domain through `domain:check`.
5. Console: rationale and citations in the rule details; docs, demo report scene and evidence.

## Carried from M2

M2 evidence is in [workflow-progress.md](../docs/workflow-progress.md); decisions in
[spec 18.5 and 18.6](spec.md#186-what-the-rule-core-owns-owner-decision-2026-12-07).

Owner actions: add `.claude/settings.json` deny rules for `domains/*/materials/**` and for the file
itself (the old `eval/materials` rules are removed in the working tree but not yet replaced).

Open items:

- The rule engine still names the lookup table `mixing` / `mixingMatrix`; the contract calls its
  categories `lookupTableCategories`.
- R29 keeps its material reference through `materialRefs` (spec 18.4).
- M3: `packages/model-providers/src/structured-output-judge.ts` names logistics in its system
  prompt; the domain must supply that description.
- The investigation desk has no direct test with a synthetic domain; replay and faults cover it.
- `agent-core` tests `agent-summary.test.ts` and `rule-pack.test.ts` read the logistics materials
  by path; a synthetic domain fixture would remove that.
- The launcher and the coordinator accept exactly one domain.
- Refusal messages insert role labels verbatim ("only Transport planner can decide on a proposal").

## Execution constraints

- Follow the verification self-check in [AGENTS.md](../AGENTS.md).
- Live-model authorization is in [spec.md, section 17](spec.md#17-bounded-live-jev-authorization-2026-10-24).
  Read the authoritative `jev-allowance.jsonl` before any live request. NVIDIA requires separate
  authorization. Do not restore an old journal to refund requests.
- Materials, their lock and `prd.md` retain owner-consent restrictions. Installed delivery
  skills are use-only. See [engineering.md](../docs/engineering.md) and AGENTS.md.
- Before every push run `pnpm check`, `pnpm replay` and `pnpm faults`. Inspect the running demo
  for changes affecting its behavior or appearance.
- Small steps use commits. Milestone archives require acceptance and synchronized evidence,
  handoff and presenter script; do not create per-step backup branches.

## Recovery cautions

Use [branch-strategy.md](../docs/branch-strategy.md) for reference identities and retired-branch
tag mappings. Baseline restoration is documented in [baseline.md](../docs/baseline.md); demo
restoration in [demo-checkpoint.md](../docs/demo-checkpoint.md). Do not resume baseline cleanup.

## UI constraint

Preserve the current graph layout and navigation contract in [design.md](design.md).
