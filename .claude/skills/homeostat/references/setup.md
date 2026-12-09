# Setup

Setup has two decisions:

1. **Scope:** what to create in the working tree.
2. **Effect:** which proved changes take effect, decided in the diff review.

For a later setup, use the same steps for only the missing or changed parts.

## 1. Inspect the project

1. Read the project's instructions, folders, tools, commands, hooks, tests, CI and tracker conventions.
2. Find the local changes that you must preserve.
3. Identify the project's purpose, type, languages, size and stage.
4. Identify its people, agent tools and operating systems. They decide the hooks and checks.
5. Follow the Start row of the action contract. Run each existing check before any change. Run a check that can change tracked files only if the user agrees. Note each result as the starting state.
6. Write the **playback**: the user's goals and problem, in a few sentences of your own words, about the project's intent, type and scope.

If an uncertainty could change the scope and the project cannot answer it, ask the user.

**Done when** items 1-4 each cite a file or command, or say "unknown" after a search; each existing check has a starting result or a `not checked: <blocker>`; and the playback is written.

## 2. Agree on the scope

1. Read the `## Removed` section of `harness/registry.md`. Suggest a removed part only when its `return when` condition now holds. Then show its removal date and reason in the parts table. If you add the part again, delete its tombstone line in the same change.
2. Read the [checklist](checklist.md) to find useful parts. Select the smallest set that meets the present needs. For a new project, choose from the usual starting set.
3. Before you name a tool or version, check its current official documentation and compatibility.
4. If the project has text rules or comments to convert, apply **Whole class first** of the [decision order](../assets/maintain.md#decision-order). Show a class table before any change:

   | Class | Count | Example | Rung |
   | ----- | ----- | ------- | ---- |

5. Show one proposal with these items, in this order:
   1. The playback and a parts table:

      | Part | Need now | Tool or skill | How to prove it | Upkeep |
      | ---- | -------- | ------------- | --------------- | ------ |

   2. A tool table. Recommend a set. Install only the tools that the user confirms by name.

      | Tool | What it does, in plain words | Say yes when | Install and network | Alternative |
      | ---- | ---------------------------- | ------------ | ------------------- | ----------- |

   3. A strictness options table. Each option is off by default. The user chooses it. A chosen option becomes a policy line and an entry with its check in `harness/registry.md`:

      | Option                               | Benefit                                                                            | Cost                                                                                                                 | Enforce with                                                                                      |
      | ------------------------------------ | ---------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
      | `Comment policy: none-in-code`       | Comments cannot drift from code. Code lessons go to tests, checks or the registry. | Tool directives such as suppression comments with a reason, and license headers, stay. Old comments need a baseline. | The linter's comment rules plus a baseline                                                        |
      | `Lint severity policy: off-or-error` | Every rule is off or error, so no warning goes unread.                             | Old violations need a baseline.                                                                                      | A config scan, or the tool's zero-warning flag such as ESLint `--max-warnings 0`, plus a baseline |

   4. In an initial setup, each part of the usual starting set that you did not choose, with the reason; skip this list for a narrow targeted request, such as adding one hook or rule. For language checks, name each tool and what it finds, so that the user can see what is missing. Name useful parts that can wait and what would make them useful.
   5. Each location that differs from the default, each dependency install, install script and network use, the exact content of each hook and permission change, and each install step that turns a hook on.

6. Ask for one reply. The user chooses the scope, confirms each tool by name, and corrects or confirms the playback. If the playback is not confirmed, leave INTENT out of the scope.

The reply authorizes the chosen parts, the listed installs, network use, hook changes and permission changes. For anything else, ask again. The user decides what takes effect in the diff review.

**Done when** the user chose each part, each tool and each strictness option, and the playback is confirmed or marked "unconfirmed".

## 3. Create the changes

Create only the chosen parts, in the working tree.

### Locations and records

Use this map. Create a location when it has its first content. Create a tool folder when the project uses that tool.

| Default location                             | Content                                                                                  |
| -------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `AGENTS.md`                                  | Short agent entry point                                                                  |
| `GLOSSARY.md`                                | Shared terms                                                                             |
| `harness/AGENTS.md`                          | Router: which harness file to read in which situation                                    |
| `harness/parts.md`                           | Parts in use and their locations                                                         |
| `harness/approval.md`                        | Approval levels                                                                          |
| `harness/lesson-loop.md`                     | Lesson states and transitions                                                            |
| `harness/maintain.md`                        | Maintenance steps, decision order and check proof                                        |
| `harness/rules/`                             | Full text of each rule, including writing rules                                          |
| `harness/lessons.md`                         | Lessons and their results                                                                |
| `harness/registry.md`                        | One entry per rule, check and policy, and the policy lines                               |
| `harness/rules/capture.md`                   | The daily-work rule for lessons                                                          |
| `harness/scripts/`                           | Project scripts, such as `loop-check.mjs`, `context-window.mjs` and `decision-trail.mjs` |
| `harness/INTENT.json`                        | The project's intent model                                                               |
| `.agents/skills/`                            | Shared project skills, usually installed with skills.sh                                  |
| `.claude/`, `.codex/` or another tool folder | That tool's settings and hooks                                                           |
| `artifacts/AGENTS.md`                        | Router for longer-lived agent output for people, such as plans and reports               |
| `docs/adr/`                                  | Important decisions and their reasons                                                    |
| `docs/as-build/`                             | Readable descriptions of the project's current state, for people                         |

1. Copy the [harness router](../assets/harness-agents.md) to `harness/AGENTS.md`, [parts in use](../assets/parts-in-use.md) to `harness/parts.md` and [approval](../assets/approval.md) to `harness/approval.md`. If lessons or rules are in scope, also copy [lesson loop](../assets/lesson-loop.md) and [maintain](../assets/maintain.md) to `harness/`. List each chosen part in `harness/parts.md`; doctor reads it. Keep only the router rows whose files exist. If artifacts are in scope, copy the [artifacts router](../assets/artifacts-agents.md) to `artifacts/AGENTS.md`.
2. If writing rules are in scope, adapt the [writing rules template](../assets/writing-rules.md).
3. In each template, fill in every placeholder. Remove the template instruction comments (`<!-- Template: ... -->`).
4. If a glossary is in scope, start with terms that the project already uses. Write each entry as **Glossary entry** in the writing rules template says. If a term has two meanings, or two terms share one meaning, ask the user. Name the file `GLOSSARY.md`.
5. If ADRs are in scope, write each important decision and its reasons as an ADR in `docs/adr/`.
6. If INTENT is in scope, draft it from the confirmed playback with the [INTENT format](intent-format.md). The user confirms the draft in the diff review.
7. If lessons or rules are in scope, copy [registry.md](../assets/registry.md) to `harness/registry.md` and [loop-check.mjs](../assets/loop-check.mjs) to `harness/scripts/loop-check.mjs`. Set each chosen policy line. Add one registry entry for each rule, check and policy that you create, in the [registry format](../assets/registry.md).
8. If lessons are in scope, copy [capture.md](../assets/capture.md) to `harness/rules/capture.md`. Its row in `harness/AGENTS.md` leads to it.

### Entry point

If the entry point is in scope:

1. Retain existing instructions that still apply.
2. Write or edit `AGENTS.md` as a short document for agents, by **Always-loaded instructions** in the [writing rules template](../assets/writing-rules.md), also when the writing rules are not in scope.
3. Add one routing line, and keep it the only line the harness adds: `Agent work (rules, checks, hooks, lessons, INTENT, glossary): read [harness/AGENTS.md](harness/AGENTS.md) before you change it. Output for people to keep: read [artifacts/AGENTS.md](artifacts/AGENTS.md) before you write it.` Drop the part for a router the project does not have.
4. Test each line: an agent needs it before it opens another file, no other project file holds it, and one look cannot find it. Move or delete each line that fails. A skill loads by its own description, so name a skill only for a project case that its description does not cover.
5. For each agent tool, check its current official documentation for how it loads instructions.
6. If a tool needs a different entry file, write that file as a small link or import. Load the shared content once.

### Tools and connections

For each chosen part, read its section in [parts](parts.md).

If another installed skill would make some of these changes, use it only if all its changes fit the chosen scope. Otherwise, make the same change by hand or leave it out.

To check that each file makes sense without this skill, search the changed project files for `homeostat`, for paths outside the project and for skill names. Each hit is a problem. Fix it or report it.

**Done when** each chosen part exists in the working tree or has a reported gap, `node harness/scripts/loop-check.mjs` passes if it exists, `git diff` shows no change outside the chosen parts, and the search has no unreported hit.

## 4. Prove the changes

1. Prove each new or changed check and each connection that you can test before the review ([proof](proof.md)).
2. Run the check command. Confirm that it passes, or that a baseline covers each remaining failure.
3. Prove a fresh clone ([proof](proof.md#prove-the-connection), row Clean copy).
4. If the project can start, run a **smoke test**: start it and observe one result as a user would.
5. Follow the End row of the action contract. Correct each failure within the scope. Then repeat the affected proof.
6. List each part that you can test only after it takes effect, such as an agent hook or server gate. Give it the verdict `not checked: needs take effect`.

**Done when** each chosen part has a [verdict](../SKILL.md#terms).

## 5. Take effect

1. Follow [take effect](effect.md) for the set of changes. The diff must include each new or changed rule, check, entry instruction, permission, hook, glossary entry and INTENT entry. The user can approve everything in one reply.
2. After the changes take effect, open a new agent session if possible. Ask it for the check command and the location of the rules. Otherwise, give this test the verdict `not checked: needs take effect`.
3. If a part has a problem that needs a new change, return to step 3 for that part.

Report parts outside the scope as possible additions.

**Done when** the changes meet the **Done when** condition in [take effect](effect.md). Setup is **complete** when every chosen part took effect, or the user rejected it. Otherwise, setup is **incomplete**. List each gap, each accepted gap and the next decision.
