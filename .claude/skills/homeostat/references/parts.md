# Parts

Read only the sections of the parts that the user chose. Use the lightest rules that fit the project. If a useful strict check fails on old code, add a baseline.

## Routers

An agent should know what to skip before it opens a file: from the path, the file name or a router, never by reading the file. A router is an `AGENTS.md` that only routes: `harness/AGENTS.md` and `artifacts/AGENTS.md`, reached from the one routing line in the root entry point.

- Write it as a decision table with the columns **When**, **Read** (or **Do**) and **Enough when**. Each **When** is a situation the agent can observe. Every matching row applies. The last row is **None of the above**: read nothing here.
- Write each path in **Read** as a link, so the link check covers it.
- Keep content out: when a router grows, move the content to its own file and leave a row.

## Link check

Use `remark-validate-links` with `remark-cli` as a development dependency. It checks local links and heading anchors across files, offline. Run it in the check command over the files agents read, such as `AGENTS.md`, `harness/`, `artifacts/` and `docs/`. Check external URLs, if at all, in a separate run that does not block.

## Function evidence

Prove function evidence with a run that shows the result a user or caller sees. A static check cannot replace it.

- If product code exists, add a real test or another repeatable check of a key function.
- If no product code exists, prove the test tool with temporary examples. Note what future product code must show.
- If the work is not code, use a repeatable check with a clear result. If none exists, report the gap.

**Done when** the part has a run that shows a user-visible result, or a reported gap.

## Start command

Set the start command. If nothing can start yet, note what is missing.

**Done when** the command starts the project, or the note names what is missing.

## Check command

Create one command that runs every chosen check and fails when any check fails. Make it read-only. Put fixes in a separate command.

**Done when** the command runs every chosen check, and one bad example makes it fail.

## Commit and final checks

1. Set up pre-commit hooks for light checks: format, lint, typecheck and fast tests.
2. Check the commit message in a hook.
3. Run the check command before push, or at another final gate.
4. Document how a fresh clone turns on its local hooks.

**Done when** each hook runs on a test commit, or its gap is reported.

## Agent hook

Use this section only if the user chose a guardrail.

1. Set up agent hooks that block dangerous Git commands before they run. The dangerous commands include push, `reset --hard`, `clean` and `branch -D`. Add other commands that the user names.
2. Give each hook a fast check and a short, clear error at the useful event.
3. Record whether the hook can block.

A hook gives feedback. It is not a security boundary.

**Done when** each hook has a recorded block result, or the verdict is `not checked: needs take effect`.

## Context warning

1. Read the agent tool's current documentation for how it shows context use.
2. If the status line command receives `context_window.used_percentage`, copy [context-window.mjs](../assets/context-window.mjs) to `harness/scripts/context-window.mjs` (default location) and use `node harness/scripts/context-window.mjs status` as that command. The script header describes its behavior.
3. If the tool supports hooks, add `node harness/scripts/context-window.mjs warn` as a hook so the agent gets the warning once.
4. If the tool offers only built-in status line items, turn on its context item. Report that the agent gets no warning.
5. Put the project's copy of a personal status line setting where people can turn it on. Show it in the diff review.

**Done when** the status line shows the use and the hook warns once, or the report names the missing agent warning.

## Handoff

Give the project the handoff format in [`SKILL.md`](../SKILL.md#report).

**Done when** the project's instructions name the handoff format and its location.

## Decision trail

1. Copy [decision-trail.mjs](../assets/decision-trail.mjs) to `harness/scripts/decision-trail.mjs` (default location).
2. Add a row only when the agent decides something that differs from the spec or fills a gap in it. Skip other forks and completed steps.
3. Run `node harness/scripts/decision-trail.mjs` without arguments to print the row format. Make `evidence` name the spec part that the decision differs from, plus a commit, file or output path.
4. Append a replacement row for a wrong row. Before the handoff, add each missing row.
5. Link the handoff to the trail. Add `.audit/` to the ignore rules unless the project commits it.

**Done when** the script writes one test row, and `.audit/` is ignored or committed by choice.

## Settings

1. Add ignore rules, line-ending settings and safe example settings when they are in scope.
2. Set the declared runtime version, such as `engines`, so that it meets the minimum of every tool the project installs.

**Done when** the runtime version meets each installed tool's minimum.

## Portable files

Make each project file self-contained: reference only skills, tools and paths that travel with the repository. If the entry point names a skill, keep the skill in the project, such as in `.agents/skills/`, or remove the pointer.

**Done when** the search in [setup step 3](setup.md#3-create-the-changes) finds no hit.

## Tickets

1. Agree on one source for specs and tickets, the ticket format and the method for ordering work.
2. If the source is in the project, create one task index.
3. If the source is external, test read access. Store credentials in the user's environment.
4. Before you test write access, get approval for the exact test and its cleanup. Without approval, report write access as `not checked: needs approval`.
5. If `to-epic` is available, name it as the skill that checks dependencies and order.

**Done when** the source, the format and the ordering method are written down, and read access has a verdict.
