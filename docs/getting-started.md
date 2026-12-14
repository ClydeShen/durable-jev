# Getting started

## Requirements

- Node 26 (26.12 or a later 26.x, as in `mise.toml` and CI; `pnpm install` refuses anything older
  or another major version). With nvm: `nvm install 26.12.1`, then `nvm use 26.12.1`
- pnpm 10 or later: it switches itself to the version in `packageManager` (12.15.0)
- Optional: with [mise](https://mise.jdx.dev) installed, run `mise install` at the repository root
  to get the same Node and gitleaks versions as CI (see `mise.toml`)
- No key needed: `MODEL_MODE=scripted` is the default, and Jev's judgements replay the answers
  recorded in the case files

## Start everything

```bash
pnpm bootstrap   # install dependencies and build
pnpm start       # build and start every service
```

Once the services are up, the end of the log shows "✔ Durable Jev demo is ready" with both
Console UI (<http://localhost:4100>) and Logistics UI (<http://localhost:4180>), and the default
browser opens Console UI (set `OPEN_BROWSER=false` to keep it closed). The demo data loads on the
first start; **Reset demo** at the top right of Console UI or `pnpm demo:reset` restores it at any
time, and the reset icon in a case header (**Reset this case**) restores only that case.

## Walk through LOG-001: general cargo from order to dispatch

1. In Console UI (<http://localhost:4100>), pick **LOG-001** on the left. Its status is "Action
   required": **Waiting for** shows `Warehouse operator`, and **Open tasks** on the right lists R39
   read-only.
2. In the middle, open **Rule graph**: boxes are rules, lines are dependencies, colours are statuses.
   Everything passes except R39 (loading) and R40 (release). Click any box to see each item's or
   leg's result, observed value and what blocks it.
3. Open Logistics UI (<http://localhost:4180>) and click **Sign in** on **Warehouse operator**
   (`wen`).
4. In the **Workspace** tab under **Current order · LOG-001**, fill in **Load scan ID** and leave
   **Seal number** blank, then click **Complete and submit** to see the server refusal. Fill in
   **Seal number** too and click **Complete and submit** again.
5. In the top-right role menu of Logistics UI (<http://localhost:4180>), switch to **Dispatcher**
   (`dee`): the order summary card on the right becomes "Ready to dispatch" and shows **Confirm
   dispatch**. Click **Confirm dispatch**. In one transaction the system checks R40 and the revision
   again, and only then marks it "Dispatched".
6. Check Console UI (<http://localhost:4100>): **LOG-001** now shows "Dispatched", R39 and R40 are
   green in **Rule graph**, and **Timeline** records every evaluation, human action and completion
   event.

Worth trying too in Logistics UI: signing in with a different role to see a wrong-role refusal, or
replaying a completed action.

## Commands

| Command | What it does |
|---|---|
| `pnpm bootstrap` | Install dependencies and build |
| `pnpm start` | Build and start every service, reading `.env` if present |
| `pnpm start:a2a` | The same, but order coordination calls the other agents over A2A (Agent Card + JSON-RPC) |
| `pnpm demo:reset` | Load the demo cases again (with the services running) |
| `pnpm domain:check <id>` | Validate `domains/<id>` against the domain contract and run its cases; see [domains/AGENTS.md](../domains/AGENTS.md) |
| `pnpm replay` | Replay the 8 demo cases, asserting each stage |
| `pnpm faults` | Fault scenarios F01–F22 (F01–F03 kill real processes and recover; F19–F22 show LLM judgements on a synthetic domain); the report goes to `var/reports/faults.md` |
| `pnpm screening` | Check classification and rule selection against the screening samples for missed rules (real Jev with `MODEL_MODE=live`) |
| `pnpm eval:portability` | Record schema reuse boundaries and source hashes; no model calls or business correctness claim |
| `pnpm eval:policy-change` | Check the approved P1 threshold in isolated copies; compare pinned/re-evaluated old orders, full-flow dispatch and process recovery; scripted only, reports under `var/reports/policy-change-*` |
| `pnpm eval:investigation` | Compare authored investigation strategies and Pi memory/SQLite recovery; scripted only, reports under `var/reports/investigation-*`; expected memory loss is not successful recovery |
| `pnpm eval:gate-change` | Characterize P2/P3 approval/evidence migration and rehearse isolated authoring; scripted only, reports under `var/reports/gate-change-*`; no cost or independent generation claim |
| `pnpm eval:jev-probe prepare` | Prepare three frozen judgement inputs offline; see [live evidence and allowance](archive/jev-probe.md); only two authoring/review slots remain, so do not rerun the live batch |
| `pnpm check` | Everything before a commit: lint (warnings fail), workspace consistency, type checks (tests and web included), architecture boundaries, knip, duplication, unit tests; each rule is in [engineering.md](engineering.md) |
| `pnpm materials:lock` | Record new hashes once you approve a change to a protected file (PRD, policy, rules, test materials); run by a person only |
| `pnpm architecture` | Regenerate [architecture-graph.md](architecture-graph.md) from the real imports |
| `pnpm security` | Check dependencies for known vulnerabilities (needs the network) |
| `pnpm spikes` | The M0 technical spikes; findings in [m0-findings.md](archive/m0-findings.md) |

## Model modes

| `MODEL_MODE` | Behaviour |
|---|---|
| `scripted` (default) | No real model is called; Jev's judgements replay `scriptedJudgements` from `domains/logistics/materials/cases/*.json` |
| `live` | Calls the real Jev (`TYPESAFE_API_KEY`). Real calls happen only when this is set to `live` explicitly |

Copy `.env.example` to `.env` and edit it; `pnpm start` reads it. `pnpm models:live-check` has each
of the two real models answer a sample question once.

## Folders

| Path | Contents |
|---|---|
| `apps/coordinator` | Order coordination service: API, completion transaction, Console UI (`4100`) and optional Domain UI (`4180`) static pages |
| `apps/web` | Console UI: read-only back-end observability and demo controls |
| `packages/agent-client` | Shared HTTP client, polling, pure entry-form logic and formatting helpers |
| `packages/agent-core` | Durable Jev Agent runtime: rule pack loading, case evaluation, human gates |
| `packages/rule-engine` | Rule graph evaluation, FEEL expressions, combinators, validation, fingerprints and invalidation |
| `packages/human-tasks` | Human task state machine and approval chains |
| `packages/model-providers` | Jev, structured output, scripted judgements |
| `domains/logistics` | The logistics domain: rule pack materials, case files, reference data, facts, evaluators, tools and the reroute investigation |
| `domains/logistics/ui` | Logistics UI: role sign-in, order entry, human tasks, proposals and order events |
| `packages/store` | SQLite, migrations, idempotent operations, outbox |
| `domains/logistics/materials` | Policy text, policy parameters, rule pack, mock data, cases |
| `var/data` | Runtime databases (not committed) |
