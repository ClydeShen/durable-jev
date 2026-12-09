# Artifacts router

Setup copies the block below to `artifacts/AGENTS.md`. The folder holds no other file until the first output: create a kind folder with its first file.

```markdown
# artifacts/

Output for people to keep, such as plans, reports and reviews. This file routes; it holds no content. Read every row that matches.

| When                              | Do                                                                                                                                                                       | Enough when                    |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------ |
| You write output to keep          | List `artifacts/`. Use the kind folder that fits, or create one named with a plural kebab-case noun, such as `plans/`. Name the file `YYYY-MM-DD-<slug>.md`. Link the source of each decision, ticket and fact. | the file is in place |
| You look for earlier output       | List the kind folder. Open only files whose names match the task. Skip `_superseded/`.                                                                                  | you found the file, or none    |
| New output replaces an older file | Move the older file to `<kind>/_superseded/`. The link check finds each link that must change.                                                                         | the check command passes       |
| You need why an output changed    | List `<kind>/_superseded/`, and open only the matching file.                                                                                                           | you found the older version    |
| None of the above                 | Read nothing here.                                                                                                                                                      | —                              |
```
