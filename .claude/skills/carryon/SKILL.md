---
name: carryon
description: Resume a session from HANDOFF.md, the handoff that an earlier session wrote. Use when the user invokes carryon or asks to continue from the handoff.
---

# Carryon

The **handoff** is `HANDOFF.md` in the repository root. It is committed with the work it describes, so it travels with the branch. It records the owner's decisions, the Git state, the findings and the ordered next steps.

You are the orchestrator and verifier. Create a subagent team with Sonnet, or Haiku for small, light and quick tasks, as the executors. Give each executor a separate write scope, and verify each result yourself.

## 1. Find the handoff

1. Read `HANDOFF.md` whole. If it is missing, say so and stop.

**Done when** the handoff is read and its next step is known.

## 2. Verify state

1. Run `git status -sb` (branch, ahead/behind), `git log -1 --oneline`, `git status --short` and `git worktree list`.
2. Compare the branch, the parent of the commit that changed `HANDOFF.md` last, and the uncommitted files with the handoff.

**Done when** the state matches the handoff, or each difference is reported to the user before any edit.

## 3. Load context

1. Read the files that the next step names, and the `AGENTS.md` rules for that kind of change.
2. Keep the handoff's owner decisions: re-ask only what it marks open.
3. Follow the handoff's working mode.

**Done when** each file the next step changes has a known location and owner rule.

## 4. Start

- `carryon` with a task or `start`: do the handoff's next steps in order, and stop where it says the owner decides.
- `carryon` alone: give four lines (branch and HEAD, working tree, next step, open owner decisions) and wait.

## 5. Close

1. Run the checks that `AGENTS.md` names for the change, at least `pnpm check`; before a push the pre-push gate also runs `pnpm replay` and `pnpm faults`. Report each failure with its output.
2. When work remains, rewrite `HANDOFF.md` for the next session. Give: what to read first, the owner's decisions, the branch and the parent of the commit that will hold the handoff, the uncommitted state after that commit, findings, the ordered next steps, the step where the owner must decide, and the working mode. Keep only what the next session needs. When no work remains, delete it.
3. Commit the work and `HANDOFF.md` together as Conventional Commits with a scope from `commitlint.config.mjs` (rule in `docs/engineering.md`). Push when the handoff or the user allows it.

**Done when** the check results are reported, and the work and `HANDOFF.md` are in one commit whose parent the handoff names, or the handoff is deleted because no work remains.
