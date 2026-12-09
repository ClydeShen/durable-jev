# Maintain rules and checks

Review when an epic ends, after a serious problem, when a `recurring` lesson has no proposal in the working tree, or when the content is hard to use.

1. Run `node harness/scripts/loop-check.mjs`. Correct each error. List each signal.
2. For each `recurring` lesson, choose a prevention by the [decision order](#decision-order). Move the lesson through the [lesson loop](lesson-loop.md).
3. Merge lessons that have the same `Class`.
4. Create and prove each other change in the working tree. Get its approval in the diff review.
5. For each removed registry entry that had taken effect (`Effective` is a date), write one tombstone line under `## Removed` in `harness/registry.md` ([format](registry.md)); discard a rejected `Effective: pending` proposal without a tombstone. If a `strong` lesson names the entry, move it in the same change by the [lesson loop](lesson-loop.md).
6. Update `harness/parts.md` and the rows of `harness/AGENTS.md` in the same change. Run `node harness/scripts/loop-check.mjs` and the check command.

Maintenance is **complete** when each reviewed item is changed, pruned, rejected or waiting for the user, and the results of loop-check and the check command are reported.

## Decision order

Choose how to prevent a problem, or how to turn text or comments into checks, in this order.

1. **Mechanism first.** Take the strongest rung that works and is worth its cost. Rungs, strongest first:
   1. Remove the cause.
   2. Change structure: types, module boundaries, APIs.
   3. Turn on an existing check rule.
   4. Add a new check.
   5. Write a text rule. Name in the registry the check that would replace it (`Interim for`).
   6. Accept: no prevention. The lesson becomes `accepted` by the [lesson loop](lesson-loop.md), not by a proposal.

   Registry `Level` maps to rungs: `structure` and `type` are rung 1 or 2; `lint`, `test`, `hook`, `ci` and `script` are rung 3 or 4; `text` and `review` are rung 5.

2. **Existing rule first.** Before a new check, search the installed tools' rule lists, then maintained plugins, then configurable rules (such as ESLint `no-restricted-syntax`). Write a custom check only when none fits. Note what you searched.
3. **Whole class first.** Before you change one instance, list every instance of the same kind (every comment, every repeated correction, every text rule). Group them by cause and choose one rung per group. Handle what remains with a baseline or by hand.

## Prove a check

1. Note `git status`. Add one error that the check must find. Confirm that the check goes **red** because of that error.
2. Replace the error with similar correct work. Confirm that the check goes **green**.
3. Repeat the test through each connection, such as the check command or a hook.
4. Note the evidence. Remove the deliberate error, and confirm that `git status` matches the note.

A check is **proved** when you see both results. If you did not run a check, report `not checked: <blocker>`.
