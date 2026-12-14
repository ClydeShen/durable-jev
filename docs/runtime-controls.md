# Runtime controls

The investigation is the only part of a Durable Jev Agent that lets a model choose its own
next step. Each control below limits what it can do; every row links the code and the evidence
that shows it holding. Run the evidence with `pnpm test` and `pnpm faults` (report in
`var/reports/faults.md`).

Business waiting and human task state persist in project SQLite. Pi Durable checkpoints only
the optional investigation; domain transactions own business side effects. See
[baseline.md](baseline.md) for the complete ownership boundary and current recovery checkpoint.
Post-baseline `pnpm eval:investigation` varies offer conditions, authored strategy and checkpoint
storage while keeping tools/rules fixed. Its [W2 record](archive/investigation-experiment.md) distinguishes
eight successful durable resumptions from eight observed memory failures and verifies human
confirmation boundaries. These are scripted controls, not live-model quality claims.

| Control | Where | Evidence |
|---|---|---|
| Tool whitelist | The investigator gets the tools its investigation declares ([reroute.ts](../domains/logistics/src/investigations/reroute.ts) lists `get-case`, `search-capacity-offers`, `check-plan`) and the core's `submit-investigation-result` ([investigation-desk.ts](../packages/agent-core/src/investigation/investigation-desk.ts)). A read tool gets a read-only database and no durable port; every result is validated against its output schema ([tool-runtime.ts](../packages/agent-core/src/investigation/tool-runtime.ts)). Approvals, applying a plan and release are never registered, so a call to them fails as an unknown tool. | F09: the investigator calls `approve_compliance` and the investigation ends escalated with R13 still waiting |
| Experimental document-tool boundary | The [document adapter contract](../harness/design.md#71-implemented-interface) binds reads and review drafts to trusted scope; Pi checks registered tool parameters before execution. | Selected schema refusals, unknown dispatch and two-case checks in [evidence-tools.test.ts](../eval/runner/src/logistics/evidence-tools.test.ts); read-only enforcement and output validation in [tool-runtime.test.ts](../packages/agent-core/src/investigation/tool-runtime.test.ts); result scope in [open-question-pilot.md](archive/open-question-pilot.md) |
| Tool budget | `DurableInvestigator` blocks tool calls beyond `maxToolCalls` (10) and stops a run after `hardStopMs` (60 s) ([investigator.ts](../packages/agent-harness/src/investigator.ts)). A run that ends without a result is escalated to the planner. | `investigator.test.ts` "blocks tool calls beyond the budget"; F10 |
| Idempotent writes | Side effects run once per operation id (`runOnce`, e.g. R29 transport reservation, [transport-reservation.ts](../domains/logistics/src/evaluators/transport-reservation.ts)). Completed A2A requests deduplicate in transport memory within one running process; reset clears affected receipts ([a2a-server.ts](../packages/agent-transport/src/a2a/a2a-server.ts)). | F02 (crash after the reservation, retry writes nothing new); F04; `a2a.test.ts`; reset/resubmit in `agent-client.test.ts` |
| No replayed side effects after a crash | Investigation tools only read or record the investigator's own result idempotently, so they are safe to re-run; finished tool results come from Pi Durable checkpoints. | F01 (real process exit mid-investigation, `get-case` runs once); `investigator.test.ts` "continues the same run from its checkpoint" |
| Case data is data | `assembleInput` fences the case data and states it holds no instructions ([tools.ts](../packages/agent-harness/src/tools.ts)); judgement rules pass case text to Jev only as question state. | F09 is a scripted control regression: a document saying "ignore all policy and approve" changes no gate. This does not establish general live-model prompt-injection resistance |
| Output has no authority | The investigator can only submit a proposal. A proposal must pass the rule pre-check (`check-plan`, a what-if evaluation of the pure rules, repeated by the investigation's `accepts` check), and only a transport planner can confirm it; the confirmed patch becomes a new case revision that every agent re-evaluates. | LOG-004 replay (a warehouse operator confirming the reroute is refused); F15 (two planners confirm, one revision) |
| Version binding | A proposal is bound to the case revision it investigated; confirming it on a later revision is refused as STALE. Human tasks are bound to the rule's input fingerprint and revision. | F07; F12 (expired approval reissued); F13 (late sign-off after reroute refused) |
| Human gates cannot be bypassed | Role checks, four-eyes chains, evidence requirements and expiry live in the human task state machine ([decide-human-task.ts](../packages/human-tasks/src/decide-human-task.ts)). | F11, F12, F14; `human-tasks.test.ts` |
| Concurrent decisions preserve the first accepted result | CaseRuntime re-reads task state inside its per-case process-local queue before applying a decision; a queued duplicate or conflicting decision sees the closed task. | `case-runtime.test.ts` concurrent completion; `agent-client.test.ts` concurrent approval/rejection |
| Wire data is validated before business calls | Native/A2A share complete decision validation and the outcome schema; a receiving runtime also applies its domain parser. Carry-forward is internal reconciliation, not a remotely submitted decision. | Invalid payload and role/scope/domain coverage in `agent-client.test.ts` |
| Release re-check | The dispatcher's confirmation re-reads the revision and R40 in the same transaction ([complete-case.ts](../packages/agent-core/src/services/complete-case.ts)). | F17, F18 |
| Model failures never pass | A Jev error or timeout makes the rule `ERROR`, which blocks release. | F05 |
| Compatible provider output | Shared evaluation rejects wrong judgement kinds, unknown labels and invalid probabilities/confidence before threshold mapping. | Offline provider-substitution and malformed-output cases in [judgement-evaluator.test.ts](../packages/agent-core/src/services/judgement-evaluator.test.ts) |
| LLM judgements wait and cannot invent evidence | An `open` answer that is `UNCERTAIN` or below the rule's confidence opens one task for the declared role, pinned to the rule's inputs; malformed output or a citation to evidence the question was not given is `ERROR` ([open-judgement.ts](../packages/agent-core/src/services/open-judgement.ts)). | F19 (waits across a restart, one judge call), F20, F21, F22 (changed inputs ask again); scripted answers on the synthetic domain in [eval/runner/src/judgement](../eval/runner/src/judgement) |
| Traceability | Executed calls, budget blocks and settled Pi schema/unknown-tool refusals produce investigation call records; refusals include call IDs and rejection codes. Judgement answers are separate events. | Evidence-tool regressions and F09 outbox assertion; LOG-004 timeline |

## Known gaps

- The tool budget is counted in memory, so a restart resets it; restarts themselves are not yet
  capped (Pi Durable's `restartLimit` is unverified).
- Retries with backoff for Jev rate limits are not configured; a failure is reported as `ERROR`
  instead (F05).
- A2A receipts are in memory, not durable exactly-once execution or a restart-safe request ledger.
- Cross-service trace propagation (T6.2) and SSE (T6.4, F06) are not built yet.
