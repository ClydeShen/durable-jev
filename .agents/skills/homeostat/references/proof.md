# Proof

Use this method to get a **red-green proof** of a check and its connection.

## Where to prove

Prove checks in the project's working tree with local fixtures and stubs. Leave each deliberate error uncommitted and temporary.

Package installation may use the network only when the action's rules and approvals allow it.

> **Caution:** install, build and check commands can run project code. Read each command before you run it. If the source is not trusted, use an isolated environment with limited access.

If you cannot prove a check safely, give it the verdict `not checked: <blocker>`. Safe means: runs inside the working tree and uses no real service.

## Prove the check

1. Record `git status`.
2. Add one small error that the check must find.
3. Run the check. Confirm that it goes **red** because of that error. A missing tool, a setup failure or a different error is not proof.
4. Replace the error with similar correct work.
5. Run the check again. Confirm that it goes **green**.

## Prove the connection

Prove each connection that the check uses. Do this in addition to the check's own proof.

| Connection  | Evidence                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| One command | With the bad example, the one command fails because of this check. With the good example, it passes.                                                                                                                                                                                                                                                                                                                                                                                                           |
| Git hook    | Run the hook file as Git runs it, with the arguments that Git passes. It fails on the bad example and passes on the good one. The project's setup step turns the hook on. Make a real test commit or push only if the user agrees.                                                                                                                                                                                                                                                                             |
| Agent hook  | Safe sample input gives the expected red and green results. The agent tool also loads the hook and runs it at the correct event. If you test only the program, give the connection the verdict `not checked: needs take effect`.                                                                                                                                                                                                                                                                               |
| Clean copy  | Check what version control stores, without a second copy: each file that the entry point, a check or a hook needs is tracked; each hook file is stored as executable (for Git, `git ls-files -s` shows `100755`); no tracked file contains a path on this machine; and the install step that turns hooks on does not fail where version control is missing, such as in a container build. For each operating system that the team uses and that you cannot run, give the verdict `not checked: outside scope`. |
| Server gate | Read-only access shows the current required setting and a real result. Configuration alone is not proof. If proof needs a test change, get approval for that change first.                                                                                                                                                                                                                                                                                                                                     |

## Record the evidence

Record the check, examples, date, tool versions and results. Keep an example as a repeatable test when its value is worth its upkeep. Keep the deliberate error out of the product. When the evidence is recorded, remove each deliberate error and temporary file. Then confirm that `git status` matches the record.

**Done when** the check and each connection have a red-green result, the server evidence in the table, or the verdict `not checked: <blocker>`. A blocker is one of the [verdict](../SKILL.md#terms) blockers.
