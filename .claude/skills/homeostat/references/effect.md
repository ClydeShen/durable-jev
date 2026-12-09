# Take effect

Use this after the working tree holds the full set of changes that must take effect together, proved as far as possible.

## 1. Decide

1. Compare `git status` with the note from before your changes. Confirm that the set contains only your changes and that other local changes are preserved.
2. Show one review:
   - the exact diff, and each action outside the files, such as an install, hook setup or server setting;
   - the reason, evidence and approval level of each change;
   - each problem, and each part that was not checked;
   - how to undo each change;
   - each test that must run after the change takes effect;
   - what each relaxed or removed check protects.
3. Wait for the user. Approval is an explicit reply that names the change, its evidence and its effect. A request that already states the exact change counts. A change with a problem or an unchecked part also needs the user to accept that gap.
4. If someone approves only part of the set, prove that part again if the choice could affect it. If anything changes, show the new review.

**Done when** each change is approved, rejected or waiting. Only approved changes can take effect.

## 2. Apply and confirm

1. Undo each rejected change. If a rejected change proposed a lesson prevention, append the `rejected` item to `Tried` in `harness/lessons.md` per the [lesson loop](../assets/lesson-loop.md), discard the `Effective: pending` registry entry without a `## Removed` tombstone, and leave `State: recurring`. Undo each waiting change too, unless the user asks you to leave it in the working tree. Leave all other changes untouched.
2. Perform each approved action outside the files, such as turning on a hook.
3. Remove an old check, uncovered rule or `harness/registry.md` entry only after its replacement and connection are proved green and its removal is approved. Removing duplicate or covered rule prose alone is at level allow once the covering check is connected and proved; removing its registry entry is at level review, during maintenance. Some connections can be proved only after they take effect.
4. Compare the result with what was approved.
5. Replace `Effective: pending` with today's date in each new registry entry, and in each changed entry whose prevention behavior changed. Leave `Effective` alone for a wording edit. When a lesson prevention change is approved and `Effective` becomes today's date, also update `harness/lessons.md` per the [lesson loop](../assets/lesson-loop.md): set `State: strong` and name the `R-` ID in `Prevention`.
6. Run the check command, if there is one.
7. Run each approved test that was possible only now.
8. Complete each approved removal that was waiting for its result.
9. Run [doctor](doctor.md) on the changed parts.
10. If something fails and the approval covers undo, undo the change. If not, report the failure and ask the user. Take any new change through **Decide** again.

**Done when** what took effect matches the approval, and each part has a [verdict](../SKILL.md#terms) or a gap that the user accepted. Report each other problem.
