# Harness router

Setup copies the block below to `harness/AGENTS.md`. Keep only the rows whose files the project has, and add a row for each project document that agents need in a stated situation. A row names a situation the agent can observe, the files to open as links, and when it has read enough.

```markdown
# harness/

How agent work is governed in this project. This file routes; it holds no rules. Read every row that matches.

| When                                                                                  | Read                                               | Enough when                                         |
| ------------------------------------------------------------------------------------- | -------------------------------------------------- | --------------------------------------------------- |
| A person points out a problem in agent work                                           | [rules/capture.md](rules/capture.md)               | the signal or lesson is recorded                    |
| You are about to change a rule, check, hook, permission, glossary term or INTENT      | [approval.md](approval.md)                         | you know the change's approval level                |
| A check fails                                                                         | [approval.md](approval.md)                         | the work is fixed, or the change to the check is shown |
| You add, change or remove a rule, check or policy                                     | [registry.md](registry.md)                         | its entry is found or drafted                       |
| You act on a lesson beyond recording it                                               | [lesson-loop.md](lesson-loop.md), then the lesson by its ID in [lessons.md](lessons.md) | the lesson's next state is clear |
| An epic ended, a serious problem happened, or a `recurring` lesson has no proposal    | [maintain.md](maintain.md)                         | maintenance is complete                             |
| You need to know which harness parts the project uses, or where they live             | [parts.md](parts.md)                               | you found the part                                  |
| Your work relies on what the project intends                                          | [INTENT.json](INTENT.json), through its check script | the related entries are found                     |
| `<a situation that needs a project document>`                                         | `<link to the document in docs/ or a spec>`        | `<what the agent needs from it>`                    |
| None of the above                                                                     | nothing in `harness/`                              | —                                                   |
```
