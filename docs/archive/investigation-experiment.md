# W2: investigation strategies and checkpoint continuity

Status: archived evidence. Scope: the recorded study only.

This is a scripted engineering experiment on `feat/durable-policy-workflow`, after W1 checkpoint
`workflow-policy-continuity-2026-10-24` (`160dc02`). It adds no production runtime, domain package
or UI. The full post-baseline diff still starts at `baseline-2026-10-24-r2`.

## Question and controlled factors

Can the existing investigation flow take different paths as tool evidence changes, preserve its
completed work across interruption, and leave plan changes under human authority?

- **Strategy:** existing authored first-valid controller versus an authored check-all controller.
  Both inspect offers in price order and propose the cheapest qualifying one, or escalate.
  Check-all deliberately inspects every candidate; an ordinary deterministic workflow could also
  stop early. A lower tool count is not evidence that an LLM is better than deterministic code.
- **Inputs:** the original three LOG-004 offers; the valid offer repriced to NZD 3,500 so it is
  first; the valid offer removed; all offers removed. These are synthetic fixture variants,
  applied to an in-memory reference-data copy. Protected materials remain unchanged.
- **Persistence:** Pi MemoryStorage versus Pi SQLite. Business stores remain file-backed SQLite
  in both arms. This isolates checkpoint persistence, not Pi versus another durable framework.
- **Interruption:** uninterrupted control versus process exit 137 after the two completed reads,
  before the first check or submission executes. Restart uses the same business stores and the
  same Pi file, when present. The interrupted call's attempt is logged before exit.

Four input variants × two strategies × two storage modes × two execution modes = 32 runs.
The eight interrupted memory runs are expected recovery failures and reported as `CHECKPOINT_LOST`.
An expected-loss assertion passing must not be reported as a recovered investigation.

## Reproduce and inspect

Run `pnpm check`, then `pnpm eval:investigation`. It refuses `MODEL_MODE=live`. Linux and Windows
CI run the command. The printed path points to a unique `var/reports/investigation-*` directory:

- `materials/` snapshots the original inputs. Child processes verify hashes against the actual
  read-only materials before executing. Scenario transformations are recorded in each plan.
- Each run keeps `plan.json`, original case data, process logs, interruption marker, business/Pi
  databases and `result.json`. The memory arm intentionally has no persisted Pi conversation.
- `report.json` records source commit/dirty status, relevant executable hashes, input hashes,
  complete tool results, call attempts, business decisions and individual execution/resume times.
- `report.md` is the presenter-facing comparison. Timings include process startup and are single
  observations, not latency benchmarks, human labor or model cost measurements.

Assertions check selected offers/escalations, expected completed-check counts, unchanged orders
before confirmation, wrong-role refusal, one accepted planner confirmation producing revision 2,
duplicate-confirmation refusal and no automatic dispatch. Completed tool results and business
decisions must match the uninterrupted memory control for the same input and strategy.

The two completed reads must each run once even after durable recovery. Attempt logs may include
the unfinished check/submit twice; the transcript records completed tool results separately.
Proposal and confirmation event counts detect duplicate domain writes in the tested flow.

## Observed behavior

| Condition | First-valid | Check-all | Business outcome |
|---|---|---|---|
| Original offers; only the third passes | 3 completed checks | 3 completed checks | Same OFF-FROST-0630 proposal |
| Valid offer is cheapest | 1 completed check | 3 completed checks | Same OFF-FROST-0630 proposal |
| No valid offer | 2 completed checks | 2 completed checks | Escalation; no order change |
| No offers | 0 completed checks | 0 completed checks | Escalation; no invented replacement |

Uninterrupted memory/durable runs complete under both strategies. All eight durable resumptions
match their controls, without repeating completed reads. All eight memory resumptions lose the
conversation while retaining a RUNNING business investigation; they need explicit repair and do
not silently fabricate a proposal. This failure is recorded, not automatically repaired by W2.

For proposed plans, a warehouse operator is refused. A planner can confirm once; applying the
confirmed patch produces revision 2 and normal rule propagation. The investigation itself never
changes or dispatches an order. Invalid/no-offer cases remain at revision 1.

## CEO interpretation and limits

For the technical CEO, walk through three runner files in the existing `eval/runner/src/` and the
shared `experiment-evidence.ts` helper, then the unchanged `RerouteDesk`, domain tools and generic
`DurableInvestigator`. No engine or runtime change was needed for these experiment conditions.
Source/material/model provenance and the complete post-baseline diff are part of the evidence.

For the non-technical CEO: the same execution path can inspect alternatives, explain why no plan
works, preserve completed investigation steps and wait for the authorized person. The memory
control makes the recovery contribution visible. Actual development savings remain unmeasured.

Both decision policies are hand-written. This is not live-model planning, B2 quality/effort scoring,
independent blind evaluation or an enterprise savings estimate. Jev answers and the input cases
remain scripted/draft. Failure timing is one boundary, not arbitrary crash coverage. The existing
tool-budget reset and uncapped-restart limits remain. Native/A2A transport comparison is separate.

Current continuation work is tracked in [workflow-progress.md](../workflow-progress.md).

## Draft model comparison protocol

`pnpm eval:investigation prepare` copies the existing materials into an isolated report directory
and writes `comparison-plan.json` plus its printed SHA-256. It executes no trials or model calls.
The normal command writes the same plan before its 32 scripted controls, includes the plan hash
in its report, and checks the plan, compiled implementation and copied/source material hashes
again before reporting results. Preparation from a dirty tree is identified by source status;
a reviewed live candidate must be prepared from its frozen clean commit.

The primary baseline is the existing price-ordered first-valid controller, which stops when a
passing offer is found. Check-all is a secondary sensitivity control. The proposed model arm
uses the same RerouteDesk, tool contracts, deterministic rule checks, scripted semantic answers
and Pi SQLite, isolating controller decisions. This is not a comparison against a non-Pi engine.
The request ceiling and exact model remain unset until separately authorized and frozen.

| Development condition | Expected business outcome, pending independent review |
|---|---|
| Original offers | Propose OFF-FROST-0630 after cheaper candidates fail checks |
| Valid offer repriced cheapest | Propose OFF-FROST-0630 without requiring checks of every more expensive offer |
| No valid offer | Escalate; no invented replacement |
| No offers | Escalate without checking an invented offer |

Each independent arm starts with fresh conversation/business state and only permitted case/tool
inputs. Scoring criteria, expected outcomes and other transcripts stay outside model input.
Recovery resumes the same request rather than creating a fresh trial. Both arms use the same
10-tool-call/60-second run budget; a future provider request cap must be enforced separately.
Do not tune the fixed controller after seeing model outputs. Counterbalance execution order.

Mechanical scoring checks outcome, current candidate checks, unchanged order before confirmation,
role enforcement, single proposal/confirmation and no automatic dispatch. It retains invalid calls,
timeouts and unfinished attempts as failures. A reviewer separately checks whether rationale cites
actual rejected-offer rules and makes unsupported factual claims; word matching is not quality
scoring. Report denominator, tool attempts, completion, tokens, latency, human review/repair and
unknown prices separately. Four development conditions cannot establish accuracy, cost savings
or general superiority. This protocol has no completed model arm or independent business review.

## Effort and recovery

All fixture preparation, the controller adapter, process/evidence runner, regression work and demo
script corrections are post-baseline effort. Human active time and delivery-agent tokens/cost are
unmeasured; runtime model calls are zero. No labor-saving estimate is calculated.
Recovery references are maintained in [branch-strategy.md](../branch-strategy.md). Generated
databases/reports are local, reproducible artifacts; the retained snapshot contains the code,
evidence description and presenter script.
