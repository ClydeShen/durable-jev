# Approval

Each change has one approval level. The names follow the host permission levels, but these levels judge what a change means, which a host cannot see: an edit to a check configuration and an edit to source code are the same tool call.

- **allow:** the agent makes the change, and it takes effect at once.
- **review:** the agent makes the change in the working tree. It **takes effect** when the user keeps it after reviewing its diff (the diff review). Until then, Git can undo it.
- **ask:** the change acts at once or is the user's own decision. Show the exact change and its effect, and make it only after the user's reply.

| Change                                                                                                       | Approval |
| ------------------------------------------------------------------------------------------------------------ | -------- |
| Record a lesson, add evidence to it, write a `Tried` item, or set a lesson to `recurring` by the lesson loop | allow    |
| Organize agent output without losing useful content                                                          | allow    |
| Remove an exact repeat of a rule, or rule prose that a connected and proved check in effect fully covers     | allow    |
| Add a rule, check or registry entry; prove a new check in the working tree first                             | review   |
| Change or remove a rule                                                                                      | review   |
| Change or remove a registry entry                                                                            | review   |
| Change or remove a check, its configuration, exceptions or baseline                                          | review   |
| Merge lessons, set a lesson to `strong`, or remove a lesson                                                  | review   |
| Set a lesson to `accepted`                                                                                   | ask      |
| Change the meaning of the glossary or INTENT                                                                 | ask      |
| Change agent permissions or hooks, or act outside the files, such as an install or a Git setting             | ask      |

Only the **Maintain rules and checks** steps change or remove a registry entry, merge lessons, or set a lesson to `strong` or `accepted`.

Approval is an explicit reply that names the change.

1. For each change at review or ask, show the exact change, its evidence and what was not checked.
2. If a change relaxes or removes a check, also show what the check protects.
3. When a valid check fails, correct the work. Change the check only through this table.
4. Make each change to a test or check visible in review.

Enforced by a tool: protected materials, their lock and this approval's own settings ([engineering.md](../docs/engineering.md#protected-files)); the comment baseline only shrinks (`scripts/check-comments.mjs`). Enforced only by people and agents: every other level in the table, including visible approval for each change to a test, check, baseline or registry entry.
