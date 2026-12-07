# Current delivery handoff

This file contains current continuation instructions only. Agreements are in [spec.md](spec.md),
task status in [roadmap.md](roadmap.md), and evidence entries in
[workflow-progress.md](../docs/workflow-progress.md). Superseded instructions and implementation
history remain in Git.

## Continue here

Use the active work branch defined in [branch-strategy.md](../docs/branch-strategy.md).
The direction is [spec.md, section 18](spec.md#18-direction-durable-agent-rule-core-and-domains-owner-accepted-2026-12-07):
a durable rule core with industry domains. Milestone M1 (roadmap T9.1) is accepted and archived as
`milestone/01-domain-contract`. M2 (T9.2), the logistics domain, is in progress: see the plan below.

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

## M2 plan

Work packages 1 to 6 are merged; package 7 (close) is in progress.

Decisions: [spec 18.5 and 18.6](spec.md#186-what-the-rule-core-owns-owner-decision-2026-12-07).
The materials are at `domains/logistics/materials` (moved and relocked). Work packages, in order:

1. **Contract.** `defineTool` takes zod `input` and `output` schemas (per-field text through
   `.meta({ description })`; the model gets `z.toJSONSchema()` output), validated `examples`, an
   enforced `mode` (a read tool's context has a read-only database and no `durable`), a UI-only
   `activity` sentence over input fields, and the context capabilities a tool needs (the case under
   investigation, the incident, `trial(patch)` for a what-if evaluation). New `defineInvestigation`
   (owner agent, instructions, tools, incident and proposal schemas, decider role, proposal to
   revision, optional scripted model). `defineDomain` gains `completion` (gate rule, role),
   `investigations`, and status and role labels in `presentation`. `validateDomain`, the guide, the
   API snapshot and the minimal fixture follow.
2. **Rule core.** Agent assembly from a `DomainDefinition` (single agent and local multi-agent);
   completion (replaces `dispatchCase`; result reasons `ROLE_NOT_ALLOWED`, `ALREADY_COMPLETED`,
   `CHANGED`, `NOT_READY`); case status from the gate rule (`READY` and `COMPLETED` replace
   `READY_TO_DISPATCH` and `DISPATCHED` on the wire; labels come from the domain); the revision
   step; the investigation desk (from `RerouteDesk`) with a core-owned result-submission tool,
   generic routes and client. The tool block an investigation sends is generated from declarations
   in a deterministic order under a token budget. The a2a test in `agent-transport` stops reading
   a domain case file.
3. **Logistics domain.** `domains/logistics` (`@durable-jev/domain-logistics`) with `defineDomain`,
   evaluators, tools and the reroute investigation; `Shipment` becomes `Order` and leaves
   `contracts` with the other logistics DTOs; tool ids become kebab-case (`get-case`,
   `search-capacity-offers`, `check-plan`, `read-case-evidence`, `submit-evidence-draft`). Frozen
   archive JSON keeps the old names. The glossary moves; `docs:check` covers
   `domains/*/GLOSSARY.md`. `packages/logistics` is removed.
4. **Composition and console.** Apps import the configured domains by package name and validate
   them; the coordinator hosts the agent that owns the completion gate rule. The console renders
   the served presentation (entry form, summary fields, labels, tool activity) and loses
   `order-entry.ts` and the tool-name switch in `timeline-text.ts`; screens stay the same.
5. **Published API from one declaration.** `agent-api` wire shapes become zod schemas that
   generate the TypeScript types and an OpenAPI 3.1 document, with a drift test; this replaces the
   hand-kept mirror and its type assertions in `apps/coordinator/src/api-contract.test.ts`.
6. **Rule-core structure.** Split `agent-core` by role (ports, services, adapters; the
   investigation desk and tool runtime possibly as their own package) so its entry tells an agent
   what to implement and what to call; no behaviour change. Remove comments outside the public
   contract types that names, types or tests already carry.
7. **Close.** Design, presenter script, evidence; replay, faults, native/A2A and browser behaviour
   unchanged; `pnpm domain:check logistics` passes.

Remaining open items:

- The rule engine still names the lookup table `mixing` / `mixingMatrix`; the contract calls its
  categories `lookupTableCategories`.
- R29 keeps its material reference through `materialRefs` (spec 18.4).
- M3: `packages/model-providers/src/structured-output-judge.ts` names logistics in its system
  prompt; the domain must supply that description.
- The investigation desk has no direct test with a synthetic domain; replay and faults cover it.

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
