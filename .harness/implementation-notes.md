# Current delivery handoff

This file contains current continuation instructions only. Agreements are in [spec.md](spec.md),
task status in [roadmap.md](roadmap.md), and evidence entries in
[workflow-progress.md](../docs/workflow-progress.md). Superseded instructions and implementation
history remain in Git.

## Continue here

Use the active work branch defined in [branch-strategy.md](../docs/branch-strategy.md).
The direction is [spec.md, section 18](spec.md#18-direction-durable-agent-rule-core-and-domains-owner-accepted-2026-12-07):
a durable rule core with industry domains. Milestone M1 (roadmap T9.1) is delivered on the
working branch and awaits owner acceptance; after acceptance, archive it as
`milestone/01-domain-contract` and start M2 (T9.2), the logistics domain.

## Open items for M2

These are gaps of the domain contract that only the logistics move can close:

- Logistics agent assembly, the release transaction, the revision step, the order status and the
  reroute investigation have no contract extension point yet. Spec 18.5 places them in
  `src/agents/`; decide how the rule core composes them.
- Logistics tools (`read_case_evidence`, `submit_evidence_draft`) use snake_case names, which the
  contract rejects. Check whether recorded investigations depend on those names before renaming.
- Investigations do not yet take tool descriptions from `defineTool` declarations (spec 18.2).
- Reference data in `materials/mock-data` is reachable only through `factsOf`; case-file extras
  (story, events, scripted judgements) are read by `cases.read`.
- The console still holds the logistics order types in `apps/web/src/order-entry.ts`; domain
  presentation is declared in `defineDomain` but not yet served or rendered.
- The rule engine still names the lookup table `mixing` / `mixingMatrix`; the contract calls its
  categories `lookupTableCategories`.
- The `OrderStatus` value `READY_TO_DISPATCH` stays until the logistics rename (vocabulary-check
  exception).
- R29 keeps its material reference through `materialRefs` (spec 18.4).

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
