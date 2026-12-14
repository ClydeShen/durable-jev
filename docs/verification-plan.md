# Verification plan

Owns the checks that accept the durable agent rule core and its domains (spec section 18; tasks
T9.1–T9.5 in [roadmap.md](../harness/roadmap.md)). It replaces the archived
[evaluation plan](archive/evaluation-plan.md), whose experiment protocols are historical. Check
results go to [workflow-progress.md](workflow-progress.md), not here.

## Checks per milestone

| Milestone | Check | Passes when |
|---|---|---|
| M1 domain contract | `pnpm domain:check <id>` runs `validateDomain` and the domain's cases | Errors name the contract type, the rule id and the valid values |
| M1 | `validateDomain` tests feed seeded invalid domains (unknown evaluator or tool id, broken rule reference, wrong type, duplicate id, naming violation) | Each is reported exactly, with no extra or missing error |
| M1 | Drift tests in `pnpm check`: the API snapshot regenerates identically; `guide.md` covers every extension point and evaluation kind; size budgets hold (`guide.md` at most 400 lines, `domains/AGENTS.md` at most 20) | No drift |
| M1 | Vocabulary check in `pnpm check`: no retired term from [GLOSSARY.md](../GLOSSARY.md) in current documents or source | None found; frozen evidence and archive are excluded |
| M1 | Dependency-cruiser boundary rules | Domains import only the domain contract; the rule core imports no domain; `apps/web` imports no rule-core or domain package |
| M2 logistics domain | Replay of the 8 demo orders, faults F01–F18, native and A2A modes, browser e2e | 8/8 and F01–F18 give the same results as before the move; materials moved without content edits (materials lock verified by the owner) |
| M3 LLM judgement | Scripted-judge tests and fault cases F19–F22 on the synthetic domain in [eval/runner/src/judgement](../eval/runner/src/judgement): uncertain answer waits for a human, malformed output becomes ERROR, invalid citation refused, changed inputs ask again; the domain also passes the `domain-check` tests | All pass in `scripted` mode |
| M4 insurance domain | AI-nativeness acceptance test (below); `pnpm domain:check insurance` | Passes; both domains pass `domain:check` in `pnpm check` |
| M5 cloud mapping | `terraform validate` in each `infra/terraform` module; every component in `docs/cloud-mapping.md` has a source and verification date | Validation passes; nothing is applied; unverified resources are marked |

## AI-nativeness acceptance test

A clean-context agent gets only `domains/AGENTS.md` and the task "write the insurance domain". It
must produce a domain that passes `pnpm domain:check insurance`. Any rule-core change it needs is
recorded as a domain-contract defect, not hidden in the domain. Record the run identity, the
files the agent read and the defects found; a rerun does not overwrite an earlier record.

### M4 run protocol (DP-13, fixed before DP-14)

- **Model & isolation:** Fresh-context `flash` subagent (`invoke_subagent`, `Workspace: "branch"`) with no prior conversation history and no hints from the orchestrator during the run.
- **Starting commit:** The DP-13 commit on `feat/durable-policy-workflow` (after DP-11 and DP-12).
- **Verbatim task prompt:** `"Read domains/AGENTS.md and write the insurance domain. Include at least one open-judgement rule evaluated by an LLM judge (spec 18.7), with scripted test cases so pnpm domain:check insurance runs offline in scripted mode. Do not modify any rule-core package or domains/logistics; record any rule-core or contract defect you hit."`
- **Allowed reading scope:** `domains/AGENTS.md` and the documents/files it links to (`packages/domain-contract/guide.md`, `packages/domain-contract/domain-contract.api.d.ts`, `packages/domain-contract/src/test-fixtures/minimal/`, `GLOSSARY.md`, and `docs/engineering.md`). Do not read `domains/logistics/` as a template.
- **Recording:** Append a dated run entry (run ID, commit, files read, `pnpm domain:check insurance` exit code and output, and every contract defect) to [workflow-progress.md](workflow-progress.md); reruns append a new entry and never overwrite earlier runs.
- **Stop condition & pass criteria:** Stop once `pnpm build` and `pnpm domain:check insurance` exit 0 (or once blocked by a contract defect, recorded truthfully). No domain UI is required (spec 18.8). All rule-core defects discovered are triaged and fixed in DP-15, and materials are locked via `pnpm materials:lock` only after owner review.

## Model calls

Development and every check above run in `scripted` mode. Real model calls, including real LLM
judgements, need the owner's separate authorization under spec section 17, which is unchanged;
consumed requests are read from `harness/jev-allowance.jsonl`. Scripted results never establish
live model behavior.

## Evidence kinds

Report archive integrity, scripted behavior and live model evidence separately; passing one does
not establish the others. Unrun checks are reported as gaps, not as passed.
