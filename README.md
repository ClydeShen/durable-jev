# durable-jev

A proof of concept for durable business agents: a console for releasing transport orders and
handling exceptions.

```bash
pnpm bootstrap   # install dependencies and build
pnpm start       # start every service; the browser opens http://localhost:4100
```

`MODEL_MODE=scripted` is the default, so the whole demo runs without any key.

## Documents

Use [branch-strategy.md](docs/branch-strategy.md) for working/recovery branches and
[workflow-progress.md](docs/workflow-progress.md) for current milestone status.
Document ownership and update rules are in [.harness/README.md](.harness/README.md).

| To | Read |
|---|---|
| Run it, walk through LOG-001, look up a command | [getting-started.md](docs/getting-started.md) |
| Write or change a domain (agents start here) | [domains/AGENTS.md](domains/AGENTS.md) |
| Give a demo of about 20 minutes (in Chinese, for the presenter) | [demo-guide.md](docs/demo-guide.md) |
| Recover the frozen runnable demo | [demo-checkpoint.md](docs/demo-checkpoint.md) |
| Review or restore the frozen experimental baseline | [baseline.md](docs/baseline.md) |
| Follow post-baseline workflow evidence, CEO viewpoints and recovery checkpoints | [workflow-progress.md](docs/workflow-progress.md) |
| Inspect the shared experimental method and approved mutations | [evaluation-plan.md](docs/archive/evaluation-plan.md) |
| Inspect P1 threshold changes and order continuity | [policy-change-experiment.md](docs/archive/policy-change-experiment.md) |
| Inspect investigation strategy and checkpoint controls, including memory recovery failures | [investigation-experiment.md](docs/archive/investigation-experiment.md) |
| Inspect approval/evidence migration and isolated authoring rehearsal | [gate-change-experiment.md](docs/archive/gate-change-experiment.md) |
| Inspect three bounded real Jev judgments and remaining request allowance | [jev-probe.md](docs/archive/jev-probe.md) |
| Review clean-context open-question trials and verify their archived evidence | [open-question-pilot.md](docs/archive/open-question-pilot.md) |
| Take over the current direction and working-branch plan | [implementation-notes.md](.harness/implementation-notes.md) |
| Understand how the agents are organised and whether they carry a large rule estate | [agent-architecture.md](docs/agent-architecture.md) |
| See the investigation's budgets, timeouts and human checkpoints | [runtime-controls.md](docs/runtime-controls.md) |
| Inspect historical development-set tuning | [tuning-log.md](docs/archive/tuning-log.md) |
| See the real dependencies between packages (generated) | [architecture-graph.md](docs/architecture-graph.md) |
| Learn the engineering conventions and which tool enforces each | [engineering.md](docs/engineering.md) |
| Inspect historical M0 technical spike findings | [m0-findings.md](docs/archive/m0-findings.md) |

## Folders

| Folder | Contents |
|---|---|
| `apps/` | `coordinator` (order coordination agent and API), `agent` (the business agent processes), `web` (the console) |
| `packages/` | The rule core: `domain-contract`, `contracts`, `rule-engine`, `agent-core` (`ports`, `adapters`, `services`, `investigation`, `assembly`), `agent-api` (published API and `openapi.json`), `agent-harness`, `agent-transport` and more |
| `domains/` | One folder per industry: `logistics` (`@durable-jev/domain-logistics`), with its source materials in `materials/` |
| `eval/` | Replay, screening and fault scenarios |
| `tools/`, `scripts/` | Development helpers |
| `spikes/` | Reproducible experiments from the M0 spikes |

Run `pnpm check` before committing; CI runs the same checks.
