# Design

Current architecture and contracts. Scope decisions are in `spec.md`; frozen baseline acceptance
is in `../docs/baseline.md`. Vocabulary is owned by [GLOSSARY.md](../GLOSSARY.md). Experiment protocols/results are linked from `../docs/workflow-progress.md`. M0 spikes are feasibility evidence, not proof that their interfaces or
whole-agent Pi Durable scheduling are integrated into the business runtime.

## 1. Tech stack

| Item | Choice |
|---|---|
| Runtime | Node 26.12.1, TypeScript 6.0.3 strict, ESM, ES2025; pnpm 12.15.0 |
| Package management | pnpm workspace, `saveExact: true`, lockfile committed, no Turborepo/Nx |
| Build | `tsc -b` (project references); Vite for the web |
| HTTP | Express 5 (the A2A SDK only offers an Express adapter) |
| Contracts and validation | Zod |
| Storage | Project SQLite business store per agent, plus investigation checkpoint, observation and order stores under `var/data/` |
| Tests | Vitest |
| Logs | pino, JSON |
| Lint and format | Biome |
| Tracing | `@opentelemetry/api` + W3C traceparent verified in a P0 spike; cross-service/restart trace integration remains T6.2 |
| Front end | Console UI (`apps/web`: Vite + React, read-only observability and demo controls) and Domain UIs (e.g. `domains/logistics/ui`: Vite + React, `@ui-sdk/react`, Tailwind CSS and shadcn tokens) |
| External dependencies | `@earendil-works/pi-durable` 1.4.0, `@a2a-js/sdk` 1.3.0, `@typesafe-ai/sdk` 0.7.0 (model `jev-1.14.0`), OpenTelemetry API 1.10.0; see `docs/archive/m0-findings.md` |

## 2. Folders

```
apps/
  coordinator/            Hosts the agent that owns the completion gate rule + orchestrator + gateway (API, Console UI static pages on 4100 and optional Domain UI static pages on 4180); imports the configured domain by package name
  agent/                  Shared service entry point: imports the configured domains (`DOMAINS`), validates them and runs the agent `AGENT_ID` selects. The logistics domain declares:
                            order-coordination  R01, R02, R08, R37–R40 (the gate rule R40); dispatcher confirmation
                            cargo-assurance     R03, R04, R09–R15, R17–R23; compliance, quality and warehouse tasks
                            transport-planning  R05–R07, R16, R24–R26, R29, R30; investigation, planner confirmation
                            commercial-control  R27, R31–R36 + CUST-* extension rules; commercial approvals
                            destination-compliance (extension demo) R41 + DEST-* extension rules
  web/                    Console UI (`@durable-jev/web`): read-only back-end observability and demo controls (reset, playback, fault injection); depends only on `agent-api` and `agent-client`
packages/
  agent-api/              The published HTTP API of the agents and the coordinator, declared once as zod schemas and endpoint data: the wire types are inferred from them, `openapi.json` is generated from them (`pnpm agent-api:openapi`, drift-tested), and the coordinator test parses its real responses against them; depends on `zod` only, with no rule-core or domain dependency
  agent-client/           Shared HTTP client (`@durable-jev/agent-client`), framework-agnostic polling, pure entry-form logic, formatting and refusal resolution; depends only on `agent-api`
  contracts/              Zod contracts: generic BusinessCase, identities, scopes, statuses and human tasks; no domain types
  domain-contract/        The only rule-core package a domain imports: defineDomain, defineTool, defineInvestigation, validateDomain, the guide and the API snapshot
  rule-engine/            Pure functions: validation, combinators, evaluation, invalidation, the extension rule index
  store/                  SQLite connection, migrations, idempotent operations, outbox (the coordinator collects events into the observation store)
  model-providers/        The Judge interface and its capabilities: jev, structured-output, llm, scripted
  agent-core/             Agent runtime, folders by role (subpath exports). `ports/` (`@durable-jev/agent-core/ports`): what a host implements, `CaseRepository`, `DurableExecution`, `Judge`, `AgentClient`. `adapters/` (`…/adapters`): `CaseStore` and `sqliteDurableExecution`, plus internal read-only database and recording judge. `services/` (root entry): rule pack, case runtime, human gates, completion, case status, revision, `CaseOrchestrator`, `LocalAgentClient`, case catalog, domain loading, agent summary. `investigation/` (root entry): the investigation desk, result tool and tool runtime. `assembly/` (root entry): `assembleAgent`, `createLocalAgents`. Imports point down only: ports, then adapters, then services, then investigation, then assembly (dependency-cruiser enforces it)
  agent-transport/        Two transports for AgentClient: native/ (HTTP client and agent routes), a2a/ (Agent Card, business task ↔ A2A Task)
  human-tasks/            Human task state machine and approval chains
  agent-harness/          Investigation runtime: DurableInvestigator on Pi Durable and its controls (tool budget, data isolation)
  service-kit/            Service boilerplate: Express, pino logs, health checks, demo role headers, error handling
tools/
  launcher/               One-command start; kill and restart processes by name (used by the demo controls)
  rule-authoring/         Rule-authoring agent: policy text → validated rule proposals and a diff
spikes/                   One-off P0 checks, not depended on by the product code
domains/
  logistics/              `@durable-jev/domain-logistics`: `defineDomain` in `src/index.ts`, `src/evaluators/`, `src/tools/`, `src/investigations/`, order schema, facts, reference data, presentation; README and GLOSSARY
    materials/            policy-v1.md, rules.json, cases/, mock-data/, screening/, authoring/ (authoring recordings)
    ui/                   Logistics UI (`@durable-jev/domain-logistics-ui`): domain-owned business front end using `@ui-sdk/react`, Tailwind CSS, shadcn tokens, `agent-api` and `agent-client`
eval/
  runner/                 Replay, screening, faults, policy continuity and investigation controls
docs/                     User documents
var/                      Runtime data and logs, gitignored
```

Dependencies point inward: `apps → packages`; `rule-engine` and `contracts` depend on no IO package;
`agent-harness` depends on no specific business. A domain imports only `domain-contract`; rule-core
packages never import a domain. Apps, `eval/runner` and `tools/` compose a domain: the apps import
it dynamically by package name (`@durable-jev/domain-<id>`), the evaluation tools import
`@durable-jev/domain-logistics` directly.

### Rule-core ports

The rule core reaches the outside through five named ports, documented in
`packages/agent-core/src/ports/` (the identity port in `service-kit`):

| Port | Interface | Adapters |
| --- | --- | --- |
| Persistence | `CaseRepository` | `CaseStore` (SQLite) |
| Durable execution | `DurableExecution` | `sqliteDurableExecution` over `runOnce`; long investigations run on Pi Durable (`DurableInvestigator`) |
| Judge | `Judge` | `ScriptedJudge`, `JevJudge`, structured-output judge |
| Transport | `AgentClient` | `LocalAgentClient`, `HttpAgentClient`, `A2aAgentClient` |
| Identity | `IdentityProvider` | `demoHeaderIdentity`, injected into the coordinator in `main.ts` |

A domain sees persistence as `SqlDatabase` and durable execution as `durable.once` on its
evaluator and tool contexts (`@durable-jev/domain-contract`).

## 3. Engineering conventions

Automated gates and review conventions are distinguished in
[docs/engineering.md](../docs/engineering.md). Business-level additions (language and test scope: [spec.md section 1](spec.md#1-delivery)):

- Names say what they mean in the business (`evaluateRuleGraph`, `invalidateDependentsOf`), no
  abbreviations; no comments in code ([engineering.md](../docs/engineering.md)).
- Every time is UTC, money in integer cents, weight in grams, temperature in integer tenths of a
  degree Celsius.

## 4. One-command experience

| Command | What it does |
|---|---|
| `pnpm bootstrap` | install + build everything |
| `pnpm start` / `pnpm start:a2a` | Build, start five services (the coordinator serves Console UI at `http://localhost:4100` and any built Domain UI such as Logistics UI at `http://localhost:4180`), announce both addresses and open the browser; the latter selects A2A |
| `pnpm demo:reset` | Clear the stores and load LOG-001 to LOG-008 |
| `pnpm check` | Lint, workspace, full types, boundaries, architecture graph, materials lock, knip, zero production clones and tests |
| `pnpm replay` / `pnpm screening` / `pnpm faults` | Replay, screening, fault scenarios; reports in `var/reports/` |
| `pnpm eval:portability` / `pnpm eval:policy-change` / `pnpm eval:investigation` | Source/schema probes, policy continuity and investigation strategy/checkpoint controls; cost comparisons are not run |

`.env.example` offers `MODEL_MODE=scripted|live`, `TYPESAFE_API_KEY`, `NVIDIA_API_KEY`. The
default is `scripted`, so the demo runs fully without keys.

Browser separation (local demo mode only):

- **Console UI** (`http://localhost:4100`): read-only back-end observability and demo controls — pick a case to inspect its agent graph, rule graph, timeline and open tasks across all roles, control playback speed, reset one case or the whole demo, and trigger fault injection (stop and restart agent services).
- **Logistics UI** (`http://localhost:4180`): domain business operations — sign in as a role, submit a new order, complete or approve human tasks, confirm or reject investigation proposals, confirm completion, and trigger scripted order revisions or business incidents.

## 5. Rule engine semantics

### 5.1 Statuses

`PASS | FAIL | UNKNOWN | NOT_APPLICABLE | ERROR | BLOCKED_DEPENDENCY | WAITING_HUMAN | INVALIDATED`

Each outcome keeps `observedValue` (a fact, such as "an excursion exists") separate from `status`
(the gate's conclusion). The judgement evaluator maps the observation to that status.

### 5.2 Rule definition

```ts
// Selected fields; the schema in packages/rule-engine/src/rule-definition.ts is authoritative.
type RuleDefinition = {
  ruleId: string
  version: string
  owner: string
  scope: string
  applicability?: Record<string, string[]>
  appliesWhen?: Expression
  dependsOn: string[]
  evaluation: { kind: 'expression' | 'code' | 'lookupTable' | 'judgement' | 'humanGate' | 'combinator'; ref: string }
  combiner?: Expression
  unknownPolicy: 'block' | 'escalateToHuman'
  inputPaths: string[]
  humanGate?: {
    taskType: 'APPROVAL' | 'OPERATION'
    steps: { requiredRole: Role; appliesWhen?: Expression }[]   // 1–3 roles
    mode: 'sequential' | 'parallel'
    distinctActors: boolean                                      // four eyes: one person cannot sign two steps
  }
  invalidationTriggers: string[]
}
```

`RuleSet` supplies an explicit root scope and optional classifier rule/scope/dimension. Logistics
supplies allowed scopes, identities, roles, applicability and invalidation vocabulary through
`logisticsRuleConstraints`; the loader normalizes unchanged legacy materials in memory. Domains
provide validated data, `factsOf`, evaluator registrations and tools to the shared runtime.
`CaseFacts` contains root/scoped collections, expression context, entity versions and optional
selection values. `CaseStore<T>` validates reads/writes with the receiving domain's parser.
Legacy cargo/leg scope identifiers and SQL column names remain compatibility boundaries.

Leaf evaluation:

| kind | Configuration | Run by | Written by |
|---|---|---|---|
| `expression` | `expression.passWhen` (FEEL; true/false/null → PASS/FAIL/UNKNOWN), optional `observe` | Built into rule-engine | The authoring agent, reviewed by a person |
| `judgement` | `judgement`: the question (choice / noul), `state` (FEEL values), `passWhen` (choiceIn / probabilityAtLeast / probabilityAtMost / selectChoicesAtLeast) | The agent layer, with a Judge (Jev) | The authoring agent |
| `humanGate` | `humanGate`: steps, mode, four eyes, `evidenceRequirements`, `expiresAfterHours` | The agent layer, with the human task state machine | The authoring agent |
| `combinator` | A `combiner` expression tree | Built into rule-engine | The authoring agent |
| `code` | `evaluation.ref` names a registered function | Domain code registered in the agent layer | A person; counts towards hand-written implementation |
| `lookupTable` | `lookupTable.categories`, `lookupTable.qualifications` and the pack's `lookupTable` | Built-in deterministic lookup-table evaluator; vocabulary supplied by the domain | Reviewed rule data plus the shared evaluator implementation |

FEEL (Friendly Enough Expression Language) evaluates deterministic business expressions. Context
aliases are supplied by the domain: logistics supplies `order`, `cargoItems`, `legs` and current
`item`/`leg`; the engine adds `params` without letting business data override it.
The FEEL filter syntax `list[condition]` is not used (feelin 8.2 returns an empty
list in these cases, which makes `every` vacuously true); write
`every i in list satisfies (not(applies) or condition)` instead. Condition trees can use a `feel`
leaf for a numeric or factual condition; `allOf`/`anyOf` work in any scope as long as they are not
nested within the same scope (a leg rule may read "any item is controlled"). `lookupTable` is
currently the cargo-compatibility table: two FEEL values `lookupTable.categories` / `lookupTable.qualifications` decided
by the rule pack's `lookupTable`, with the offending entries as the observed value. Any `params.X`
in an expression must be declared in the rule's `parameters` and exist among the policy
parameters; FEEL syntax is checked at start-up validation.

`Expression` is a JSON tree of `and | or | not | ifThen | allOf(scope) | anyOf(scope) | ref(ruleId)`
told apart by `op`; `ifThen` uses `condition` / `consequence` fields (so `then` is not taken for a
thenable). There are two more leaves: `fact(path, equals|includes)` reads an input fact (a
declared context alias reads that context, otherwise the current scope member), and
`observed(ruleId, equals|includes)` reads an upstream rule's observedValue (such as the branch R04
chose); a missing value is UNKNOWN.

### 5.3 Combinator semantics

Non-terminal statuses are called pending: `UNKNOWN | BLOCKED_DEPENDENCY | WAITING_HUMAN | INVALIDATED`.

| Combinator | Rule |
|---|---|
| `and` | Any FAIL → FAIL; else any ERROR → ERROR; else any pending → the first pending; else all PASS → PASS. NOT_APPLICABLE children are ignored; empty after that → NOT_APPLICABLE |
| `or` | Any PASS → PASS; else any pending/ERROR → that status; all FAIL → FAIL |
| `not` | PASS ↔ FAIL, everything else unchanged (UNKNOWN cannot become PASS) |
| `ifThen(c, t)` | c is FAIL/NOT_APPLICABLE → NOT_APPLICABLE; c is PASS → t; c is pending → BLOCKED_DEPENDENCY |
| `allOf(scope, e)` | An empty set → UNKNOWN (never passes by default); otherwise `and` over the members |
| `anyOf(scope, e)` | An empty set → UNKNOWN; otherwise `or` over the members |

A rule whose dependencies are not done is itself BLOCKED_DEPENDENCY and records `blockedBy`.

Graph evaluation (`evaluateRuleGraph`) runs in topological order, one instance per scope member:

1. `appliesWhen`: FAIL/NOT_APPLICABLE → the rule is NOT_APPLICABLE; pending →
   BLOCKED_DEPENDENCY; ERROR → ERROR.
2. A combined rule evaluates its `combiner` directly, without dependency gating (the combinator
   semantics handle pending).
3. A leaf rule: every dependency in `dependsOn`, apart from those `appliesWhen` already references,
   must be PASS or NOT_APPLICABLE, otherwise BLOCKED_DEPENDENCY with those dependencies in
   `blockedBy`; an order-level rule that depends on item or leg rules aggregates them with ALL (an
   empty set is UNKNOWN). A rule like R33 ("only when R32 fails") puts R32 into `appliesWhen`, so
   R32's FAIL does not gate it.
4. An evaluator that throws → ERROR; a missing evaluator → ERROR; UNKNOWN with
   `unknownPolicy = escalateToHuman` → recorded in the graph's `escalations`. That output alone
   does not create a human task; actual human work comes from configured gates and domain flow.

### 5.4 Validation

At start-up: references exist, expression types, no cycles (topological sort), parameters exist in
the policy parameters. On failure the service refuses to start a release.

### 5.5 Invalidation and incremental evaluation

- Each check fingerprints its rule id/version, declared or extracted expression/judgement inputs,
  relevant entity versions and upstream fingerprints. Human-gate parameter/applicability edits
  require explicit rule-version discipline: the P1 stale-task observation remains a known limit.
- An entity change → `invalidationTriggers` find the directly affected rules → propagated
  downstream along the dependency graph → recorded as invalidated → unchanged reusable results
  are retained, while expressions, human gates and combinators are evaluated again.
- A human task is bound to its target revision and `inputFingerprint`. When the fingerprint
  changes the task is cancelled and a new one, linked by `supersededBy`, is opened; when only the
  revision moves on and the rule's inputs did not change, the open task is carried to the new
  revision (`carryForward`) and stays valid.
- Multi-role approval chains: each step is its own APPROVAL task (one role, with the
  `approvalChain` chainId/stepIndex/stepCount/mode). In sequential mode the next step opens once
  the previous one is approved; in parallel mode they open together. All approved → the gate
  PASSes; any rejection → FAIL and the other steps are cancelled; any expiry → the chain lapses
  and is started again; on invalidation the whole chain is replaced by a new one. With
  `distinctActors` one person cannot approve two steps of a chain, and two steps of the same role
  make a "two-person review". Steps may carry `appliesWhen` (a compliance reviewer added for
  controlled goods, a second commercial manager above the second credit tier). Business tasks
  persist in CaseStore SQLite; they are not Pi Durable child tasks. Implemented in `packages/human-tasks`:
  `decideHumanTask` checks role, expiry, target revision (fingerprint), evidence fields, step order
  and four eyes before anything is final; `chainOutcome` / `stepsToOpen` / `gateStatusOf` compute
  the chain's state, which steps to open and the gate status. When a chain expires or is cancelled
  or replaced, the gate is UNKNOWN and the owning agent starts a new chain.
- A late human decision on a stale or closed task is refused; the existing task/event records
  retain its history. Concurrent decisions re-read task state inside the per-case process-local
  queue so a second result cannot overwrite the first accepted result.
- Implementation: when an order is revised, CaseRuntime compares the entity versions of the old and
  new facts to find the change (such as `r2 (route, carrier, quote)`), `invalidateDependentsOf`
  finds the affected rules, a `result.invalidated` event is written, and re-evaluated results carry
  `invalidatedBy` so the UI can show which change invalidated them; a document's version is a short
  hash of the document and warehouse record contents and changes only when the content does;
  `evaluateRuleGraph(..., { previous })` reuses code / lookupTable / judgement results whose
  fingerprint is unchanged (Jev is not called again), while human gates and combined rules are
  evaluated every time. Entity versions are order-level, so changing one leg evaluates every leg
  under the same trigger again: conservative for that entity-change path, not a guarantee about
  arbitrary policy edits.

## 6. Services and flow

- Terms follow [GLOSSARY.md](../GLOSSARY.md): an agent is a durable rule service (an A2A identity
  outside, a rule pack and judges inside). An LLM loop that chooses its own tools is an
  investigation, an optional part inside an agent.
- Collaboration uses interchangeable native HTTP or A2A adapters. Coordinator propagation of
  revised facts and foreign outcomes triggers commercial/cargo work after a reroute; it is not
  autonomous peer planning. A2A creates one terminal task per capability call; business human
  waiting is represented by returned human tasks, not A2A `input-required`. Agents have separate
  stores and no cross-app code imports. Native/A2A validate the same outcomes and decision shapes;
  receiving runtimes also validate domain data before storage. Request receipts are in-memory,
  deduplicate completed retries in-process and are cleared on reset; they are not durable state.
- Composition at the edge: `DOMAINS` (set by the launcher, default `logistics`) names the domains.
  `loadDomains` imports each by package name through the app's own `import()`, runs `validateDomain`
  and checks agent ids are unique. `AGENT_ID` selects one of the domain's `AgentDeclaration`s and
  `assembleAgent` opens its store (the agent's, its evaluators' and, for an investigation owner,
  the investigations migrations), creates the evaluators it owns, builds facts with `factsOf` and
  loads the rule pack with constraints derived from the declarations. The coordinator hosts the
  agent that owns `completion.gateRule` and serves the domain's presentation; the agent that owns an
  investigation opens its desk (`openDesk`). `createLocalAgents` assembles every agent in one
  process for the replay runner and the faults.
- Extension: a new agent starts from the same template (service-kit + rule pack + Agent Card), the
  launcher/coordinator endpoint configuration supplies its address, its A2A card is discovered
  on use, and R40 gains one dependency. The domain's agent declarations validate its identity.
  Existing agent business implementations are reused. Agents are split by responsibility, approvers, release
  cadence and data ownership, not by rule count.
- Each agent owns its rule outcomes and human waiting in project SQLite. Pi Durable
  owns the optional investigation conversation and completed tool checkpoints. Domain transactions
  own proposals, reservations and dispatch side effects. There are no competing owners for a
  business transition. Agent-wide Pi scheduling was demonstrated separately in the T0.8 spike;
  it is not integrated into the current business runtime.
- Structured leaves use FEEL expressions, the mixing lookup table or registered domain code;
  unstructured leaves use a judge. Each definition has one evaluation kind. A definition
  never executes two kinds.
- The coordinator owns the order revisions and the order-level aggregation (R08, R37–R40), and gets
  the agents' results over A2A or the native interface; dependency scheduling is a deterministic
  state machine.
- Propagation across agents: every agent loads the whole rule pack and runs only the rules it owns;
  other agents' results come from the orchestrator (unreported means UNKNOWN). Each round
  `CaseOrchestrator` hands every agent the others' latest results to evaluate in parallel, until no
  status or fingerprint changes, with a fixed limit of 12 (not an unbounded-depth guarantee).
  A human decision is routed by the rule in its task id to the owning agent, which
  then triggers propagation. The orchestrator depends only on the `AgentClient` interface: an
  in-process implementation for the replay runner, an HTTP one at run time, and an A2A one.
- Business services expose a native HTTP task interface; `agent-transport`'s a2a/ wraps an A2A
  server around it.
- Human tasks are owned by their agent (reusing the state machine in `packages`); the web gathers
  the agents' task queues. Role identity is
  simulated by the `x-demo-role` header, and the server checks permissions.
- Completion: `completeCase` (agent-core) takes the domain's `{ gateRule, role }`. When a person of
  that role confirms, the current revision and the stored gate-rule outcome are checked in one
  SQLite transaction after synchronization; only a valid pass marks the case `COMPLETED` and
  records `case.completed`. `caseStatusOf` derives the generic case status from the same gate rule.
  Logistics passes `{ gateRule: 'R40', role: 'dispatcher' }`; its console words (Ready to
  dispatch, Dispatched) are labels.

## 7. Runtime harness

### 7.1 Implemented interface

`DurableInvestigator<Scope>` in `packages/agent-harness/src/investigator.ts` exposes `open`,
`begin`, `run` and `close`. `run` receives a conversation id, stable request id, task and business
data; retrying the same request resumes its Pi checkpoint. Options supply instructions, typed
domain tools, a scope resolver, a scripted/live model and a budget. `storage: 'memory'` uses Pi's
MemoryStorage; a file path uses Pi SQLite storage.

`InvestigationTool<Scope>` supplies name, description, parameter schema and execute function.
Tools are registered as replay-safe. The rule core builds them from a domain's `defineTool`
declarations (`investigationTools` in `packages/agent-core/src/investigation/tool-runtime.ts`): the model gets
the zod input as JSON Schema, each call is validated against `input`, and its result against
`output` before the model sees it; an invalid result is a failed call recorded as a refusal. A
read tool gets a read-only database (`prepare` throws for a statement SQLite does not report as
read-only) and no durable port; a draft tool gets the database, the durable port and `record`.
The core's `InvestigationDesk` (`packages/agent-core/src/investigation/investigation-desk.ts`) runs one
investigation per case revision from an `InvestigationDefinition` and supplies the result tool
`submit-investigation-result`. Logistics declares `get-case`, `search-capacity-offers` and
`check-plan` for the reroute investigation, which explores replacement transport capacity; its
`accepts` check repeats the rule pre-check before a proposal is recorded. The tool block an
investigation sends is generated in name order and kept under a token budget (a test in
`eval/runner/src/logistics/reroute-tool-block.test.ts`).

The experimental logistics tools `read-case-evidence` and `submit-evidence-draft` are not part of
the reroute investigation. The trusted call context supplies the case, its revision and the
investigation ID; model arguments cannot select that scope. Reads return shipment documents with canonical-JSON
SHA-256 fingerprints. Draft submission transactionally checks the current case revision and
cited document IDs, versions and fingerprints before using `runOnce` to record one draft event.
Identical retries return the saved result; conflicting replacement requests raise a conflict.
Validation precedes deduplication, so changed evidence can invalidate a retry. Fingerprints prove
content identity, not semantic support or proof of reading. The tools provide no authentication,
referral, approval, shipment mutation or release capability and has no browser/API route.
Document-tool schemas reject additional properties. Draft storage selects declared fields and
applies trusted scope separately, including for internal callers that bypass Pi validation.
Protocols and recovery evidence belong to [docs/archive/open-question-pilot.md](../docs/archive/open-question-pilot.md).

### 7.2 Controls

| Control | Where |
|---|---|
| Tool allow-list | Only domain-supplied tools are registered; approvals, field actions, applying a plan and dispatch are absent |
| Budgets | Pi beforeTool hook enforces 10 calls; `run` aborts after 60 seconds by default; no configured three-retry/two-request-round guarantee |
| Idempotent writes | Business operation ids and SQLite unique constraints; proposal confirmation checks current revision |
| Crash recovery | Pi reuses completed tool results; replay-safe tool implementations must tolerate unfinished-call retries |
| Isolated input | `assembleInput` fences case data as reference material, separate from system instructions; not a universal prompt-injection guarantee |
| Output has no authority | The agent can only `submit-investigation-result`; the rule engine and human gates decide |
| Revision binding | Domain proposals carry their investigated revision; confirmation refuses a stale proposal; human tasks bind revision and fingerprint |
| Loops and repeated crashes | Tool budget and timeout are implemented; restart count is not capped and restart resets the in-memory tool budget |
| Traceability | Tool calls and investigation transitions emit domain events; semantic answers are recorded separately |

Each row has an evidence test or fault scenario in `docs/runtime-controls.md`.
Execution attempts are recorded before domain execution. After a tool round settles, the harness
reads committed Pi diagnostics and also reports unknown-tool and invalid-argument refusals with
their call ID and rejection code. Budget blocks keep their existing pre-execution record. These
callbacks can replay after interruption; call IDs identify repeated audit deliveries, not a
claim of exactly-once telemetry. The execution budget does not cap provider request attempts.

### 7.3 Investigation evidence

[Investigation strategy controls](../docs/archive/investigation-experiment.md) and
[document investigation controls](../docs/archive/open-question-pilot.md) own the protocols and findings.
The generic harness and domain transaction boundary above are shared; experiments do not imply
whole-business-flow Pi ownership or model reasoning.

## 8. Model adapters

```ts
interface Judge {
  readonly provider: 'jev' | 'structured-output' | 'scripted' | 'llm'
  readonly capabilities: JudgeCapabilities
  ask(question: JudgeQuestion, state: JudgeState): Promise<JudgeAnswer>
}
```

Question kinds are `choice`, `noul` and `open`; each judge declares which it answers, and rule
semantics for the `llm` judge and `open` questions are in [spec.md 18.7](spec.md#187-llm-judgement-owner-decision-2026-12-08).
Implementations: `JevJudge` (official SDK, `jev-1.14.0`), `StructuredOutputJudge` (pi-ai NVIDIA
`nemotron-3.5-lightning-30b-a3b`, forced to call the `submit_answer` tool and validated against the
schema), `ScriptedJudge` (replays by questionId + input hash, falling back to the question's
default entry), `LlmJudge` (open questions; live mode only). Jev rate-limit backoff is not configured; a failure blocks as ERROR rather than
being approved. A
`JudgeAnswer` keeps the provider's raw fields and the business mapping.
The shared judgement evaluator validates the judgement kind, declared choice labels and finite
probabilities/confidence in [0, 1] before mapping an answer to a gate. Invalid output raises a
provider error and graph evaluation records ERROR. Choice distributions/confidence remain
optional; a provider without distributions is not equivalent for multi-label classification.

## 9. Observability

### 9.1 Two-level graph views (Console UI)

AgentOverview and RuleGraph use `@xyflow/react` 12 and `elkjs` 0.12 layered layouts. Both support
clicking a node for its summary or card and moving from an agent to its rules. Double-clicking
an agent opens its filtered rule graph through the same navigation as the drawer's icon action.
Pointer single-click waits 350 ms to allow double-click; keyboard activation is immediate.
The total rule graph retains its existing layout without agent-region backgrounds.

| Level | Nodes | Edges | Node card (no inner detail) |
|---|---|---|---|
| Overview (agents) | Each agent | Rule dependencies between agents, with A2A call counts | Name, responsibilities, availability, rule pack/version and evaluator counts, case count, open tasks by role, Agent Card link |
| Inside an agent (rules) | Rules, human gates (approval chains included), boundary nodes for other agents' rules | `dependsOn` | Rule id and title, how it is evaluated (code / Jev / human), status in the selected case and blockedBy |
| Node details | — | — | Rule policy text, expression/question, dependency and current result; the timeline exposes recorded judgement/investigation events. Complete call-tree/trace navigation remains T6.2/T6.3 |

- With a case selected, both levels are coloured by that case: the overview shows its state in each
  agent, the inner view the rule statuses. Without a case, the overview shows the architecture and
  totals.
- Data: Agent Cards (static), each agent's `GET /agent/summary` (with
  `AgentSummary` in `agent-core`), the rule pack (inner graph), the observation store (A2A tasks,
  events).

- Events go to each service's outbox table; the coordinator's collector gathers them into
  `var/data/observability.sqlite`; Console UI reads them through the query API by polling
  snapshots.
- Identifiers provide case/revision correlation. Cross-service `traceparent` propagation and
  restart span linking remain T6.2; do not infer them from the separate M0 trace spike.
- Business correctness does not depend on the observation store.

### 9.2 The console knows no domain

Console UI (`apps/web`, port `4100`) is a read-only back-end view over `@durable-jev/agent-api` and
`@durable-jev/agent-client`, keeping only playback, reset and fault injection controls. It has no
role selection, no order entry, no business mutation calls and no domain words: it renders
`GET /api/domain` (`caseName`, `statusLabels`, `roleLabels`, `caseFacts`, `completion`,
`investigation`, `scopes`, `changeLabels`, `eventTexts`, `checkNotes`). Role colours follow a
role's place among `roleLabels`. `validateDomain` checks every declaration, and
`console-guard.test.ts` plus `console-readonly.test.ts` verify that Console UI stays domain-free
and read-only.

Business operations live in each Domain UI (for logistics, `domains/logistics/ui`, port `4180`),
built with `@ui-sdk/react`, Tailwind CSS, shadcn tokens, `@durable-jev/agent-api` and
`@durable-jev/agent-client`. Pure client logic (HTTP client, polling, `entry-form.ts` number
scales, grouped choices, summary, changed sections and sample tags, plus formatting and refusal
text resolution) lives in `@durable-jev/agent-client` without React dependencies. Repeated items
in order entry are edited rather than added or removed, and the Domain UI surfaces server refusals
verbatim without evaluating rules client-side.

