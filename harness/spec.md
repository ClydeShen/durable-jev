# Spec: the agreed scope

## Branch policy amendment (owner-approved 2026-10-25)

Follow [branch-strategy.md](../docs/branch-strategy.md) for the accepted working/reference branch
policy, archive conditions and recovery identities. It supersedes earlier per-stage backup plans.

The baseline is `prd.md` (v0.3). This file records the decisions agreed with the user; it wins on
any conflict.

## 1. Delivery

- Deliver in phases and take shape fast: an end-to-end slice that can be demonstrated early, then
  deepen step by step.
- Small commits; light unit tests only, no coverage target.
- Self-explanatory code: meaningful names, few comments.
- One command to build, one to start; the PRD's key points can be shown and checked with simple
  actions.
- A full demo without any key: model calls support a `scripted` replay mode; the user switches to
  `live` once they have keys.
- Development is always `scripted` and never calls the real Jev / NVIDIA (the user's request of
  2026-10-21). Only an explicit `MODEL_MODE=live` allows real calls; without an injected test
  transport, `JevJudge` / `StructuredOutputJudge` refuse to be built outside live mode. Once
  everything runs, switch to live to tune: question wording, label descriptions, probability
  thresholds and the authoring agent's prompt; no training or fine-tuning (a PRD 1.2 non-goal).
- Everything in the code base is English; only `docs/demo-guide.md`, the presenter's script, is
  Chinese (the user's request of 2026-10-23).

## 2. Folders

- `harness/`: a shared working aid autonomously maintained by delivery agents for decisions,
  plans, limits, progress and handoffs. It is not the application runtime or permission to change
  owner agreements; protected files retain their existing restrictions.
- `docs/`: documents for the user (getting started, demo guide, runtime controls, M0 findings, final
  report).
- `eval/`: test materials, fault scenarios, replay runner. Protected materials move to
  `domains/logistics/materials` in milestone M2 without content edits (owner decision, section 18);
  the owner runs `pnpm materials:lock` and updates the `.claude/settings.json` deny paths and
  `CODEOWNERS`.

## 3. The runtime harness is a design thread

Purpose: when a reviewer asks "how does the agent runtime stay safe and under control", point at
the runtime harness and at where each control sits and what proves it.

- Every control lives outside the model and is enforced by deterministic code; the model only
  proposes a next step and has no authority.
- `packages/agent-harness` makes the controls first-class in its interface, not tied to Pi Durable.
- `docs/runtime-controls.md` lists each control: the means, where it sits, its source (Pi or this
  project), the PRD item, and the evidence (a test or fault experiment).
- Do not overstate Pi: capabilities not verified in P0 are not written as "provided by Pi".

## 4. Scope cuts (first round)

Not now, added later if needed:

- B5 (comparison with other durable frameworks).
- B6's performance tiers at 100 rules.
- The console's "experiment comparison" page (benchmark results go to report files first).
- The full 90 + 18 samples. The first round covers LOG-001 to LOG-008 and a few development samples
  per scenario family.

## 5. Labelling

The agent proposes answer keys; they count only after the user reviews them. Unreviewed labels are
marked `reviewStatus: draft` in their file, and results based on them are not evidence for any
conclusion.

## 6. External dependencies and credentials

The user obtains the keys for Jev and the generative model. Without a key, the related spike only
checks the interface shape and records that honestly in `docs/archive/m0-findings.md`.

## 7. Model choice (2026-10-19)

- Only Jev for now (`TYPESAFE_API_KEY`, model `jev-1.14.0`).
- The generative model is NVIDIA (built into pi-ai, `NVIDIA_API_KEY`). Candidates:
  `nvidia/nemotron-3.5-lightning-30b-a3b` for B1 structured output and
  `nvidia/nemotron-3.5-super-vl-120b-a12b` for the investigation agent. The keys arrived on
  2026-10-21; with `MODEL_MODE=scripted` the scripted models (pi-ai faux provider) are still used.
- No other LLM besides Jev and NVIDIA.

## 8. Core concept: the durable agent (2026-10-21, redirected 2026-12-07)

The primary goal is a rule core that is industry-agnostic, with each industry supplied as a domain.
A domain's policy, rule packs, facts, evaluators, tools, roles and agents are validated against the
domain contract. Judges such as Jev are configurable through explicit interfaces. A2A standardizes
agent discovery, capabilities, task exchange and configuration. Vocabulary is owned by
[GLOSSARY.md](../GLOSSARY.md); the direction is in section 18. "Durable Jev Agent" is only a
historical label and does not restrict the judge interface to Jev. Current Pi/SQLite ownership is
stated in section 12, not inferred from the label.

- One agent belongs to one domain: a rule graph (declarative configuration: dependencies,
  applicability, state, invalidation) + evaluators + human gates + durable persistence, exposed as
  an A2A agent.
- Optional rule authoring (a generative model) writes the rules from the policy text: the rule
  graph, the expressions of structured rules, Jev's questions for judgement rules; they take
  effect after human review. When authoring is used, the path is policy text → generation → review
  → replay. Reviewed direct rule-data changes are equivalent.
- At run time: judges answer the judgement rules (descriptions, notes, documents, customer
  instructions); structured rules (weights, times, amounts, matrices) deterministically run the
  expressions the authoring agent generated, doing what code does best.
- Grounds: in the probe of 2026-10-21, writing structured rules directly as Jev Noul questions got
  4 of 12 cases consistently wrong, all of them wrong releases (overload, over credit, temperature
  excursion, forbidden mixing).
- Each agent owns its human tasks; the coordinator only aggregates the agents' states and runs
  the final completion transaction.
- An investigation (a generative model + Pi Durable, an optional part inside an agent) is used
  only when the rules cannot reach a result and evidence or an alternative must be found.
- The logistics agents: order coordination, cargo assurance, transport planning, commercial
  control, plus the destination compliance agent for the extension demo. They collaborate in three
  ways: dispatch and aggregation, peer requests, change notifications.
- The console has an overview: zoomed out to agent level, it shows each agent's basics and their
  relations at a glance; the same graph form zooms in to an agent's own rule flow.
- `docs/agent-architecture.md`, for a technical CEO: the agents and their responsibilities,
  collaboration patterns, how to extend, maintenance and operations, known limits.
- Wrong releases and other validation failures are primary robustness findings; zero wrong
  releases is a target, not a result to manufacture.

## 9. Evaluation priority: a durable rule core with domains

Primary acceptance concerns:

- Domain isolation: a domain supplies its policy, versioned rule packs, typed facts, parameters,
  evaluators and tools through the domain contract. The rule core contains no domain terms.
  Policy changes are validated and both existing-case activation modes work.
- Judges: a declared judge contract, with Jev as the priority real judge and the LLM judge added
  in this direction. Verify compatible substitution, output validation, uncertainty and failure
  behavior; do not assume all judges expose identical capabilities.
- A2A operation/configuration: verify discovery, capability/task contracts, agent identity,
  endpoint/profile configuration and receiving-domain validation. A2A standardizes agent exchange,
  not the policy language or all industries' fact schemas.
- Stability and robustness: identify actual state/checkpoint owners; verify waiting, restart,
  idempotent side effects, stale decisions, invalid inputs and bounded failures. Preserve observed
  limitations and distinguish scripted controls from model judgements.
- AI-nativeness: a clean-context agent can write a domain from the core alone (section 18).
- Flexibility: logistics runs as the first domain and motor insurance as the second, both through
  the same rule core, with the complete diff and limits shown.

Record failures and unknowns honestly. Large provider performance matrices and cross-domain A2A are
optional extensions. Synthetic results do not establish enterprise migration pricing, production
readiness or a universal savings factor. Untested work is incomplete, not a design deviation;
deviation requires implemented behavior that conflicts with an accepted contract.

## 10. Research scope: capability, suitability and limits

- This is a capability-exploration POC, not a product delivery. Completing the capabilities in the
  direction of section 18 is in scope; synthetic logistics materials remain an acknowledged
  experimental condition.
- Record observable runtime investigation, tool use, collaboration, human waiting and recovery.
  Distinguish authored workflow logic from judgements the agent actually makes; an automated fixed
  path is not evidence of dynamic planning.
- Record unsuccessful attempts, unsupported changes, unsafe outcomes and manual interventions as
  findings. A negative result or a narrow useful capability is a valid research outcome.
- Do not turn observed limitations into implementation requirements unless they block a milestone
  in the roadmap. Preserve the original baseline.
- Production policy routing and a production-readiness checklist are not prerequisites. Do not
  extrapolate synthetic results into enterprise-scale savings or cost claims.

## 11. Extension shape: minimal SOLID

- Keep the repository small. A second domain adds its own policy, rule packs, facts, evaluators
  and tools, using the existing rule core.
- Do not duplicate the rule core, runtime, services or console for insurance. The domain contract
  and its ports (persistence, durable execution, judge, transport, identity) are in scope, with no
  abstraction beyond what the two domains need and no new packages for minor responsibilities.
- Keep business concepts in the domain; do not scatter domain-name conditionals throughout the
  rule core or hide business logic inside generic configuration.
- The CEO-facing source walkthrough must show the complete diff for adding a domain: added
  materials, domain logic, wiring and any rule-core changes. A small extension is the target to
  test, not a claim to manufacture.

## 12. Shared concept: domain agents with a common execution contract

- Necessary decoupling of the current implementation is in scope. Minimal SOLID does not mean
  preserving logistics-specific assumptions inside shared rule, runtime or transport contracts.
- Each domain supplies its agent responsibilities, policy and rule packs, typed facts, tools
  and evaluators. A domain may contain several collaborating agents; keep the
  existing logistics agents rather than forcing one agent per industry.
- Share rule evaluation, agent lifecycle, durable execution integration and A2A task contracts.
  Every evaluation kind and the investigation are capabilities of the same agent concept, not
  separate industry-specific execution stacks.
- A2A standardizes discovery, task exchange and status, not business fact schemas. Validate those
  with the receiving domain's contract; do not obtain flexibility by removing validation.
- Durable execution is a port of the rule core. The local adapters are the project SQLite store
  for case state and waiting, and Pi Durable for investigations. Identify checkpoint, resume and
  side-effect ownership explicitly; keep one owner per workflow transition. Do not claim that the
  whole flow runs on Pi Durable merely because investigations do.
- Use the two concrete domains to drive the smallest shared contracts in existing packages.
  Keep declarative evaluation deterministic; an LLM does not replace exact calculations
  or authorization checks. Preserve existing logistics outcomes throughout the extraction.

## 13. Checkpoint, cleanup and measurement order

The runnable demo was preserved before cleanup. The accepted experimental baseline excludes
agreed pre-baseline preparation costs; all further adaptations count. Keep logistics behavior,
folder structure and code patterns while testing policy changes, durable investigation and
cross-domain reuse. Do not restart the completed baseline cleanup.

## 14. Owner-approved experimental baseline freeze (2026-10-24)

The owner accepted the functional and structural baseline. [baseline.md](../docs/baseline.md)
and its manifest own the accepted implementation, hashes, evidence and restoration instructions.
Keep frozen references unchanged; freezing grants no protected-material or live-call permission.

## 15. Baseline documentation recovery revision (2026-10-24)

The r2 recovery revision aligns documentation with the same accepted code/material baseline.
It does not reset costs or replace original evidence. Reference identities and retired-branch
mappings belong to [branch-strategy.md](../docs/branch-strategy.md).

## 16. Post-baseline workflow implementation (2026-10-24, revised 2026-12-07)

- Continue on the active work branch; no automatic PR or merge.
- Use the five milestones in the branch strategy and task acceptance in the roadmap.
- Keep a complete post-baseline diff. Technical review examines contracts, state ownership and
  reuse; business review examines policy effects and limitations.
- The effort ledger is closed. From now on only the split between rule-core code and domain code
  and data is observed; it is never a target (owner decision E).
- Approved logistics mutations are P1 (threshold), P2 (second sign-off) and P3 (inspection report),
  defined in [evaluation-plan.md](../docs/archive/evaluation-plan.md#first-experiment-logistics-policy-changes).
  Validate both old-policy retention and new-policy re-evaluation. Approval covers those synthetic
  mutations, not all surrounding labels or edits to protected source materials.
- Every milestone archive includes current evidence, handoff and presenter actions. Current docs
  record accepted scope, observable state and reproducible evidence; discussion and implementation
  chronology remain in Git. Document ownership is defined in [README.md](README.md).

## 17. Bounded live Jev authorization (2026-10-24)

- The owner authorizes up to five real Jev API request attempts in each of four next steps:
  rule-authoring/review cost evaluation, agent versus fixed-workflow comparison, independent
  blind evaluation, and motor-insurance adaptation. Total ceiling: 20 attempts from this approval.
- Use the allowance only at suitably prepared checkpoints, after scripted checks and input/
  acceptance criteria are frozen. It is a ceiling, not a requirement to spend all calls.
- Count actual outbound Jev request attempts, not whole runs or calls to a wrapper function.
  Retries and failed/timed-out requests consume allowance once attempted. Do not transfer unused
  allowance across steps, reset it after restart, or start an unrestricted live replay.
- Before the first request, enforce and persist the per-step/total allowance at the request
  boundary. The existing SDK disables its own retries, but that is not a cross-run budget guard.
  These are authorization rules; recording them does not itself implement that guard.
- This approval is for Jev only. NVIDIA generation/planning calls require separate approval;
  there is no implicit authorization from enabling MODEL_MODE=live or possessing API keys.
- Five calls per step support bounded probes, not statistical accuracy, savings or scale claims.
  Blind inputs/answers require independent custody; all existing protected-material restrictions
  remain. Earlier historical calls are outside this newly granted allowance.

## 18. Direction: durable agent rule core and domains (owner-accepted 2026-12-07)

[GLOSSARY.md](../GLOSSARY.md) owns the vocabulary and [ADR 0001](../docs/adr/0001-agent-means-rule-service.md)
the meaning of "agent". Milestones are in [branch-strategy.md](../docs/branch-strategy.md) and
tasks in [roadmap.md](roadmap.md).

### 18.1 Direction

1. **Intent.** Follow the industry durable-agent direction: durable execution combined with
   agents, human-in-the-loop and standard agent protocols (MCP for tools, A2A between agents).
   Industry examples appear only in the cloud migration document and are not runtime
   dependencies. Where the industry makes an LLM-driven loop durable, this project makes the
   agent, a deterministic rule service, durable; LLM loops support it but are never agents.
2. **Rule core and domains.** The rule core is industry-agnostic. Each industry is a domain that
   supplies its policy, rule packs, facts, evaluators, tools, roles and agents. Logistics is the
   first domain; motor insurance is the second.
3. **AI-native core.** An agent with no prior context learns from the core alone how to write a
   domain and how to use the core's capabilities, following the principles in 18.2. There is no
   sandbox.
4. **Evaluation kinds and judges.** Each rule has one evaluation kind: expression, code, lookup
   table, judgement, human gate or combinator. A judgement rule names its judge: scripted, Jev or
   the LLM judge. LLM judgements answer open-ended questions and return a rule status, a
   rationale, citations and a confidence. When one is uncertain, the rule waits for a human
   decision; malformed output becomes ERROR. Only people make decisions. The LLM never plans the
   main flow and holds no authority over approvals, plans or completion.
5. **Durable execution is a core port.** One owner per workflow transition (section 12).
6. **Code where code belongs.** Choose code, rule data or an LLM judgement by stability,
   determinism and testability. Less hand-written code may result; it is not a goal or an
   acceptance criterion.
7. **No cost comparison experiments and no independent answer-key evaluation.**
8. **The console UI is decoupled.** The console UI is a client of the agents' published API, not
   of rule-core internals, and it knows no domain. Domain-specific presentation in it is data the
   domain declares (field labels, case summary fields, entry-form schema) that it renders
   generically. A domain's business front end is its domain UI (18.8), not part of the console UI.

Unchanged: the tech stack, the scripted-development rule and live-call authorization (sections 1
and 17; LLM judgements use the existing provider stack and are scripted during development),
frozen baselines and evidence, and the pre-push gates.

### 18.2 AI-native design

The principles draw on the [herdr research](../docs/research/herdr.md), in this project's terms;
the size budget is this project's own.

| Principle | Project form |
|---|---|
| The typed contract is the manual | `domain-contract` exports are fully typed; JSDoc states limits, defaults, failure modes and an example; `guide.md` says the types are the truth |
| The manual is generated from the real registry | Evaluation kinds, extension points and statuses are declared once in `domain-contract`; the API snapshot, the guide's coverage check and the tool descriptions given to investigations derive from that declaration |
| Layered entry: short, then concept, then detail | `domains/AGENTS.md` points to `guide.md`, which points to the contract types |
| Fast, exact feedback | `pnpm domain:check <id>` validates a domain and runs its cases; errors name the contract type, rule id and valid values |
| The running system describes itself | The A2A Agent Card and `GET /agent/summary` report each agent's domain, version, rule packs and evaluation kinds |
| Drift tests | In `pnpm check`: the API snapshot is regenerated and compared; the guide covers every extension point and evaluation kind; every domain passes `domain:check`; the validator rejects seeded invalid domains |
| Real examples | Logistics is the reference domain; insurance is the second |
| Size budget | `guide.md` at most 400 lines; `domains/AGENTS.md` at most 20 |

Acceptance test for AI-nativeness: a clean-context agent gets only `domains/AGENTS.md` and the
task "write the insurance domain". It must produce a domain that passes `pnpm domain:check
insurance`. Any rule-core change it needs is recorded as a domain-contract defect.

### 18.3 Cloud migration document and Terraform example

- `docs/cloud-mapping.md` maps every component to AWS and Azure, many-to-many, preferring
  vendor-managed services. It marks what stays custom (the rule core), gives each service's status
  with source and verification date, and lists the design changes a migration would force.
- `infra/terraform/{aws,azure}` holds capability-based modules with pinned providers. Only
  `terraform validate` runs; nothing is ever applied. Unverified resources are marked.
- Cloud services appear only in these two places.

### 18.4 Protected materials (owner decision D)

Protected `eval/materials` move to `domains/logistics/materials` in M2 without content edits. The
owner runs `pnpm materials:lock` and updates the `.claude/settings.json` deny paths and
`CODEOWNERS`; the lock and edit protection then cover `domains/*/materials/**`.

The materials keep their own field names (owner decision, 2026-12-07). Their rule packs use
`evaluator`, the kinds `semantic` and `decisionTable`, and the `semantic` block. The rule core
translates these names to the contract's names when it reads a rule pack, using `fromMaterialRule`
in `rule-engine`. Tools that write material files write the material names. When a material rule
references a code evaluator by a name that breaks the naming rules (logistics R29), the evaluator
keeps a kebab-case id and declares that name in `materialRefs`. New domains use the contract's
names and plain evaluator ids.

### 18.5 Domain layout, boundaries and naming

```
packages/
  domain-contract/                 @durable-jev/domain-contract: the only rule-core package a domain imports
    src/
      index.ts                     Named exports: defineDomain, defineEvaluator, defineTool and contract types
      define-domain.ts             The typed domain definition, the single source of a domain's metadata
      validate-domain.ts           Validation of a domain: rule graph, references, types, ids
    guide.md                       How to write and validate a domain, for agents and people
    domain-contract.api.d.ts       Generated snapshot of the public declarations; drift-checked
  rule-engine/ agent-core/ contracts/ human-tasks/ store/ agent-transport/
  model-providers/ agent-harness/ service-kit/
                                   Rule-core packages: they depend on domain-contract, never on a domain
domains/
  AGENTS.md                        Short pointer for agents working on a domain: read the guide, then the contract
  logistics/                       @durable-jev/domain-logistics (moved from packages/logistics and eval/materials)
    package.json
    README.md                      Coverage, agents, roles, known limits
    GLOSSARY.md                    The domain's own words; self-contained, listed in GLOSSARY-MAP.md
    src/
      index.ts                     export default defineDomain({ ... })
      evaluators/<evaluator-id>.ts One file per evaluator; file name = id used in the rule pack
      tools/<tool-id>.ts           One file per tool; file name = tool id
      investigations/<id>.ts       One file per investigation: `defineInvestigation({ ... })`
    materials/                     Protected source material, same layout as today's eval/materials
      policy-v1.md  rules.json  policy-parameters.json  facts-catalog.md
      cases/  mock-data/  screening/  authoring/
    ui/                            Optional domain UI, @durable-jev/domain-<id>-ui (18.8)
  insurance/                       @durable-jev/domain-insurance, same shape
docs/
  cloud-mapping.md
infra/
  terraform/README.md  aws/  azure/
```

Why this shape:

- **No manifest file.** `defineDomain` in `src/index.ts` is typed, so the domain's metadata is
  checked by the same types that serve as its manual. A separate JSON manifest would duplicate it.
- **No CLI.** Domains are workspace packages in the same repository. Validation runs through
  `pnpm` scripts like the project's other actions, and the running system already describes
  itself through the A2A Agent Card and `GET /agent/summary`.
- **One protected folder per domain.** `materials/` keeps the project's existing name for
  protected source material. The lock and edit protection then cover `domains/*/materials/**`.
- **No released-API floor.** Domains compile in the same workspace, so `pnpm typecheck` already
  catches breaking contract changes. The committed snapshot exists to make every contract change
  visible in review.

Boundary rules (enforced by dependency-cruiser):

- A domain imports only `@durable-jev/domain-contract` and its own declared third-party
  dependencies.
- Rule-core packages never import a domain. Apps compose domains at the edge: the configured
  domain ids are imported dynamically by package name, `@durable-jev/domain-<id>`.
- `domain-contract` depends only on pure packages (`contracts`, `rule-engine` types).
- Domains never import each other or rely on each other's terms; cross-domain work goes through A2A. Each domain stays self-contained: its folder holds everything it needs besides the rule core.
- The console UI (`apps/web`) imports no rule-core or domain package. It depends only on the published HTTP API contract and renders domain-specific content from what a domain declares.
- A domain UI (`domains/<id>/ui`) imports no rule-core package and no other domain; it depends only on the published HTTP API contract (18.8).

Naming conventions:

| Item | Convention | Checked by |
|---|---|---|
| Domain id | kebab-case; equals the folder name under `domains/` | `validateDomain` |
| Package name | `@durable-jev/domain-<id>` | sherif, `validateDomain` |
| Domain entry | `src/index.ts` default-exports `defineDomain({...})` | typecheck |
| Evaluator and tool ids | kebab-case. A rule references an id, and `src/evaluators/<id>.ts` or `src/tools/<id>.ts` defines it, so a reference leads straight to its file | `validateDomain` |
| Rule ids | Unique within a domain; the rule core qualifies them as `<domainId>/<ruleId>`. Existing ids (R01, CUST-*, DEST-*) are kept | `validateDomain` |
| Case files | `materials/cases/<CASE-ID>.json` (e.g. `LOG-001.json`); insurance gets its own prefix | `validateDomain` |
| Agent ids | kebab-case, unique across the configured domains (e.g. `cargo-assurance`) | `validateDomain` at startup |
| Generated files | First line states the generator and "do not edit" | drift test |

### 18.6 What the rule core owns (owner decision, 2026-12-07)

Whatever is generic belongs to the rule core; a domain declares it as data. The rule core owns
agent assembly, completion, the case status, the revision step and the investigation lifecycle
(start, propose or escalate, a person confirms or rejects, a confirmed proposal becomes a
revision, stale proposals are refused). A domain declares its completion (the gate rule and the
role that confirms it), the words a person sees for statuses and roles, and each investigation
through `defineInvestigation`. Domain code is limited to facts, evaluators, tools, investigation
instructions and the mapping from a proposal to a revision.

Tool declarations follow one principle: an agent learns how and when to use a tool from one
typed declaration, cheaply. The tool-level description says when to use the tool; input and
output schemas, validated examples and typed behaviour fields say how. Behaviour fields are
enforced, not advisory. Everything an investigation or the console shows about a tool is
generated from the declaration.


### 18.7 LLM judgement (owner decision, 2026-12-08)

- A judgement rule may name its judge in an optional `judge` field: `scripted`, `jev` or `llm`.
  Without it, the agent's default judge answers, so the logistics materials keep their judge. Each
  judge declares its capabilities (the question kinds it answers and what its answers carry); an
  agent refuses to assemble a rule whose judge cannot answer the rule's question kind.
- LLM judgements answer a new question kind, `open`: the answer is a status (`PASS`, `FAIL` or
  `UNCERTAIN`), a rationale, citations to the evidence the question was given and a confidence.
  Jev keeps the `choice` and `noul` kinds.
- An `UNCERTAIN` answer, or a confidence below the rule's threshold, makes the rule wait for a
  person: the rule is `WAITING_HUMAN` with one human task for the role the rule declares, built on
  the human-gate machinery. Approval gives `PASS`, rejection `FAIL`. The task is pinned to the
  rule's inputs; changed inputs cancel it and the judge is asked again.
- Malformed output, and a citation to evidence the question was not given, give `ERROR`.
- Scope: shown by tests on a synthetic domain and by fault scenarios. Logistics and its demo are
  unchanged; insurance (M4) is the first domain to use the LLM judge. The console shows a
  judgement's rationale and citations in the rule details when present.

### 18.8 Console UI and domain UI (owner decision, 2026-12-11)

[GLOSSARY.md](../GLOSSARY.md) defines both terms.

- The console UI is back-end transparency only: logs, events, rule and agent graphs, judgements,
  replays and demo controls (stopping and starting services, resets, playback). It performs no
  business operation and offers no business role to act in; it shows which role a case waits on.
- Business operations move to a domain UI: entering a case, deciding human tasks, confirming an
  investigation's proposal, completing a case and the simulated business events. A person signs
  in as one of the domain's roles and sees the tasks assigned to that role.
- Each domain may ship its own domain UI with its own theme and role-specific screens; logistics
  has one, imitating a simple SaaS product. It lives in the domain's folder as `ui/`, a separate
  workspace package `@durable-jev/domain-<id>-ui`.
- Both UIs are clients of the agents' published API only: neither imports a rule-core package,
  and neither evaluates a rule. Role, approval and completion checks stay in the services; a
  domain UI shows their refusals as returned.
- A domain UI is optional. The insurance domain (M4) needs none: its acceptance is unchanged and
  the console UI shows its cases.
- Fault injection (stopping and restarting an agent's service) is a console UI capability that
  belongs to no role. Logistics no longer declares `technicalEvaluator` or its demo operator, and
  the domain contract drops `presentation.serviceControlRoles`: a domain does not decide who may
  inject faults. The protected PRD's "Technical evaluator" means the person evaluating the
  demo, not a domain role.
- Layers, from deep to surface: the rule core knows no domain; a domain supplies its policy, rule
  packs, roles and presentation as data; the agents' published API is the only way in; the
  console UI observes the whole system and injects faults; a domain UI lets a person in one of the
  domain's roles do business operations. Neither UI evaluates a rule.
- Stack: React with [UI SDK](https://github.com/vercel-labs/ui) (`@ui-sdk/react`) for every
  interactive behavior, styled with Tailwind using the shadcn design system (CSS-variable theme,
  `cn`, preset look). No shadcn component that brings its own primitives (Base UI, Radix, React
  Aria) is installed, so there is one behavior layer. Versions are pinned; UI SDK is in beta. The
  console UI keeps its stack.
- The layout explains itself: folder names, file names and code names are the same words
  (kebab-case on disk). `src/roles/<role-id>/workspace.tsx` is what one declared role sees after
  signing in; `src/tasks/<rule-id>.tsx` exists only for a human-gate rule that needs its own form,
  and `src/tasks/default.tsx` serves the others. A test fails when a role folder or task file names
  no declared role or human-gate rule, or a declared role has no folder. `ui/AGENTS.md` routes an
  agent: what to read, the steps, what to produce; `domains/AGENTS.md` links to it.
