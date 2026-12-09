# Retro

Conduct a retrospective on the coding sessions since the last retro, or on the range that the user names. Turn lessons into **prevention**, and prune what no longer helps. Use normal product work for a product fix.

If the project has no `harness/` folder, recommend `setup` and stop.

Formats: the [lesson loop](../assets/lesson-loop.md), the lesson format and signals in [capture](../assets/capture.md), the registry in [registry](../assets/registry.md).

## 1. Select and trace the lessons

1. Read the project's approval and writing rules.
2. Run `node harness/scripts/loop-check.mjs` if it exists ([loop-check](../assets/loop-check.mjs); `--help` shows flags, TSV output, and exit codes). Fix each error first. Read every lesson in state `recurring` together with each `recurred-after-prevention` signal, then the other signals.
3. Read Git for what nobody recorded, in the commits since the last retro or the range the user names: suppressions added, tests deleted, check configuration disabled, and a baseline file that grew or shrank.
4. If the user names a target, select it. Otherwise, select the lessons, rules and related checks. Also look for mistake classes in recent commits, reverts, review comments, user corrections and comments that explain workarounds. Look where agents lose time or make mistakes: finding files, checks that exist but are not connected, a project without any commit or CI check, long always-loaded instructions, costly tool calls, rules that change nothing, and information that agents cannot reach. If the user names a doctor finding, confirm it against the current project. Use the related [doctor](doctor.md) checks as a read-only step if needed.
5. For each selected lesson, find the observed problem, evidence, cause and source. The source can be intent, the plan, the code, a tool, a check or a rule.
6. Confirm each claim with a result, code, a log, a review or a user correction. An agent's claim is only a lead. Mark an unconfirmed cause as "not confirmed".
7. Count a repeat only when separate events have the same cause. A user correction of a rule that already exists, but that nothing enforces, is a repeat. Several notes about one event count as one event. A serious problem needs evidence, but it does not need to repeat.
8. If the source is unclear intent, ask the user.
9. If the same correction keeps failing, or two fixes keep replacing each other, check their shared assumption. Do this before you propose another rule.

**Done when** each selected lesson has a problem, evidence, cause status and source. A gap is allowed only after you searched Git, reviews and corrections for the evidence.

## 2. Combine

1. Group lessons by cause, not by similar wording.
2. Merge open lessons with the same `Class`. Retain the older ID and append the newer evidence. Delete the newer lesson in the same change.
3. List conflicts, outdated rules, and rules or checks that have no current effect.
4. Retain a lesson only if it will still hold in six months and changes what an agent does. Drop one-time details that change, such as commit IDs, versions and counts. If a skill should have started but did not, record that its description needs a change.
5. Ask the user to resolve each conflict.

**Done when** each selected lesson belongs to one cause or stands alone, and each conflict has a decision or is marked as open.

## 3. Choose prevention

For each repeated or serious problem, choose the rung by the [decision order](../assets/maintain.md#decision-order). Move each lesson by the [lesson loop](../assets/lesson-loop.md). Name the registry ID in `Prevention` when the lesson becomes `strong`. Write a `Tried` item as that table says.

For removing the cause or changing the structure, propose the product change and its acceptance condition. Change the product only if the user also requested that work. The lesson stays `recurring` until the result is confirmed and the user approves.

For a new check:

1. Use the smallest scope that prevents the problem.
2. Write an error message that says what is wrong, why it matters and how to fix it, with the file, type or function to use instead.
3. Connect the check in the working tree. Get a [red-green proof](proof.md) of the check and each connection that you can test before the review. Where you can, prove that it fails on the real past mistake. Give any other connection the verdict `not checked: needs take effect`.
4. Run the check on the current project files. Review every finding.
5. If the check rejects valid work, make it more precise. Then prove it again.
6. If it finds old problems, propose a baseline that fails only when a change adds more. An exception sits on the offending line with a reason beyond making the check pass, an expiry date and the person who approved it; record it in that entry's `Exceptions` field in `harness/registry.md` ([format](../assets/registry.md)) so `loop-check` tracks expiry.

Use a text rule when no reliable check can make the decision. Put such a judgment rule where the reviewer reads it, because the reviewer holds a diff and less context than the implementer. If a one-time problem is not serious, retain its lesson or explain why it has no further use.

When no stronger rung is left or when choosing `Accept` (rung 6), follow the [lesson loop](../assets/lesson-loop.md) instead of proposing a weaker rung or a registry entry: ask the user in the report to accept the lesson or keep it `recurring` with a reason, and set `State: accepted` only after they accept with no proposal waiting.

**Done when** each selected problem has one chosen rung and its evidence, an `Accept` question per the [lesson loop](../assets/lesson-loop.md), or a reason to wait. Each proposed check has a [verdict](../SKILL.md#terms). Each proposed rule, check and policy has a registry entry in its proposal, and each proposal carries its ready diff so one approval reply can take effect.

## 4. Find what to prune

Mark content for pruning only when its condition is met:

| Content                | Condition                                                                                                                                                                                           |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Exact repeat           | Another file has the full text. Replace the repeat with a link where readers need it.                                                                                                               |
| Text of a rule         | A connected and proved check fully covers it. Keep any part that needs judgment.                                                                                                                    |
| Detail in a lesson     | Its prevention is proved. Keep the problem, cause, prevention and evidence link while they can help to find a repeat.                                                                               |
| Whole lesson           | Another record keeps all its useful information.                                                                                                                                                    |
| Unused rule or check   | Evidence shows that its protection is no longer needed. Show the protection, evidence and how to restore it. A check that never fails can still prevent serious harm.                               |
| Entry past `Review by` | Check with evidence whether its `Reason` still holds. Remove an entry on evidence of its reason, not on a count. If the reason is unknown, remove it only as a reversible trial with restore steps. |
| Overlap                | Two entries cover the same class. Retain the one that is proved and cheaper; propose the other for removal.                                                                                         |

Loop-check prints `review-due`, `upstream-changed`, `over-budget` and `exception-expired`. For `upstream-changed`, follow `Derived from` to the changed rule and change or remove the entry with it. Find covered text, overlap and registry drift (a check in the configuration with no entry, or an entry with no check) by reading the registry and the check configuration, or take them from a doctor report. Mark each entry with one of these findings or `review-due` as retain, change or remove, with evidence.

Removing an entry needs the same approval as adding it. State each removed entry's ID, reason and restore steps in the diff review. For an entry that had taken effect (not a rejected `Effective: pending` proposal), add a tombstone under `## Removed` in `harness/registry.md` ([format](../assets/registry.md)) stating the `return when` condition that justifies the part; setup reads these lines. If a `strong` lesson names the removed entry, move it in the same change by the [lesson loop](../assets/lesson-loop.md). Git holds the removed text. If the registry is over budget, each proposal that adds an entry names one removal candidate.

Retain a record when evidence, an approved decision, the law or another requirement still needs it. If version history does not keep the old content, get approval before any useful information is removed.

**Done when** each selected rule, check and lesson is marked retain, change or prune, with evidence.

## 5. Take effect

1. Make the lesson changes that the approval table lets an agent make directly. Record each problem that a person points out during retro as [capture](../assets/capture.md) says.
2. Create all other changes in the working tree, with their registry entries. Include each change that depends on them, such as a link, a tool or old rule text. Prove the whole set as far as you can before the review.
3. Follow [take effect](effect.md).
4. Run loop-check again. It must pass.
5. If a change that took effect causes a problem that needs a new change, return to step 3 (Choose prevention).

**Done when** each change took effect as approved, was rejected, or is waiting. Each selected lesson has a result or a reason to wait, useful lessons remain, and each approved prune is complete. The changes meet the **Done when** of [take effect](effect.md#2-apply-and-confirm). If no change is useful, give the evidence.
