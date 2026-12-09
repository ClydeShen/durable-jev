# Capture signals and lessons

<!-- Template: keep as written. Change a path or command only when the project differs. Remove this comment. -->

Use this rule in daily work, setup and the maintenance steps. Record a signal when a person points out a problem, because that data is gone after the session. Record it before the session ends.

- Describe the event and its cause, not a person's fault.
- Git and the registry hold everything else. The maintenance steps in `harness/maintain.md` read them.
- Any agent may add a lesson, add evidence and set `recurring`. The approval table in `harness/approval.md` lists the rest.
- Edit by ID.

## Signals

| ID                 | Notice when                                                                              |
| ------------------ | ---------------------------------------------------------------------------------------- |
| `user-correction`  | A person corrects agent work or repeats an instruction.                                  |
| `missed-by-checks` | A person finds a problem that every check missed.                                        |
| `not-useful`       | A person says a check result or rule is not useful, or shows that agents misread a rule. |

`node harness/scripts/loop-check.mjs` prints six more signals. Record nothing new for them.

| loop-check signal           | Do                                                                    |
| --------------------------- | --------------------------------------------------------------------- |
| `threshold-reached`         | Set the lesson to `recurring`. Send no notice.                        |
| `recurred-after-prevention` | Leave the lesson. The maintenance steps handle it. Doctor reports it. |
| `review-due`                | Leave the entry. The maintenance steps handle it. Doctor reports it.  |
| `upstream-changed`          | Leave the entry. The maintenance steps handle it. Doctor reports it.  |
| `over-budget`               | Leave the entry. The maintenance steps handle it. Doctor reports it.  |
| `exception-expired`         | Leave the entry. The maintenance steps handle it. Doctor reports it.  |

## Record a signal

1. Choose the class name: lowercase kebab-case, the problem in two to four words, such as `comment-explains-name`. Describe the problem, not the signal or a person.
2. Search `harness/lessons.md` for `- Class: <name>` and for a similar name.
3. Read the state of the lesson with that class, then follow this table:

   | State of the lesson with the class | Do                                                                                                                                                                                                                                                                                                               |
   | ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
   | none                               | Add a lesson at the end of the file. Use the next free ID: the highest `L-` number plus one. Set `State: candidate`; if `Serious: yes`, set `State: recurring` and tell the user at once (see [Tell people](#tell-people)).                                                                                      |
   | `candidate`                        | Add `; YYYY-MM-DD <link or quote>` to `Evidence`. Count one event once. If the events now reach `Recurrence threshold` (in `harness/registry.md`) or the lesson gets `Serious: yes`, set `State: recurring` and notify per [Tell people](#tell-people) (at once for `Serious: yes`, otherwise the notice below). |
   | `recurring`                        | Add `; YYYY-MM-DD <link or quote>` to `Evidence`. Count one event once. Leave `State` and send no notice, unless the event newly makes it `Serious: yes` (tell the user at once).                                                                                                                                |
   | `strong`                           | Add the event to `Evidence`. Leave `State`. If the event is dated after the prevention's `Effective`, add the notice below. An earlier or same-day event is history.                                                                                                                                             |
   | `accepted`                         | Tell the user. Record nothing.                                                                                                                                                                                                                                                                                   |

`Evidence` is the date the event happened, not the date you record it, plus a link (commit, PR, review or ticket) when one exists. Otherwise it is a short quote of the person's words, at most 15 words. A chat message has no link.

**Done when** the event appears once in `Evidence` of one lesson, or the user was told about an `accepted` lesson, and `node harness/scripts/loop-check.mjs` passes.

## Tell people

- Say it only in the task that recorded the event, when this rule set the lesson to `recurring` or the event is dated after its prevention's `Effective`. Add one line at the end of that task's report: `<ID> needs the maintenance steps.` Say it once.
- For a lesson with `Serious: yes`, tell the user at once instead of that line.
- When an epic ends, list the IDs of open `recurring` lessons in one line for the user. Skip the line when there are none.

## Lesson format

```markdown
## L-0003: Agents explain unclear names in comments

- Class: comment-explains-name
- State: recurring
- Signal: user-correction
- Evidence: 2026-12-01 src/a.ts review; 2026-12-04 commit 1a2b3c
- Cause: not confirmed
- Prevention: none
- Tried: 2026-12-10 rung 5 text rule: recurred
```

- `ID`: never reuse one. `Signal`: ID of the first signal from the table.
- `Cause`: the confirmed cause, or `not confirmed`. When a lesson becomes `accepted`, add `; accepted: <reason>`.
- `Tried` (optional): `; `-separated items `YYYY-MM-DD rung <n> <short name>: <result>`, where the result is `rejected`, `failed proof` or `recurred`. Only the maintenance steps write it.
- `Serious: yes` (optional): one event is enough for `recurring`. Set it only when the person calls the problem serious, or when the harm is serious or hard to reverse, such as lost or leaked data or wrong money.

**Done when** each lesson you touched passes `node harness/scripts/loop-check.mjs`.
