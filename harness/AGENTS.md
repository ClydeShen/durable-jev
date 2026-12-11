# harness/

How agent work is governed in this project. This file routes; it holds no rules. Read every row that matches.

| When | Read | Enough when |
|---|---|---|
| You start or resume delivery work | [HANDOFF.md](../HANDOFF.md), then [spec.md](spec.md), [design.md](design.md) and the [roadmap](roadmap.md) task it names | you know the next step and its acceptance |
| You write or move a document | [README.md](README.md) | you know its owner, lifecycle and writing rules |
| A person points out a problem in agent work | [rules/capture.md](rules/capture.md) | the signal or lesson is recorded |
| You are about to change a rule, check, hook, permission, glossary term or baseline | [approval.md](approval.md) | you know the change's approval level |
| A check fails | [approval.md](approval.md), then the rule in [docs/engineering.md](../docs/engineering.md) | the work is fixed, or the change to the check is shown |
| You add, change or remove a rule, check or policy | [registry.md](registry.md) | its entry is found or drafted |
| You act on a lesson beyond recording it | [lesson-loop.md](lesson-loop.md), then the lesson by its ID in [lessons.md](lessons.md) | the lesson's next state is clear |
| A milestone ended, a serious problem happened, or a `recurring` lesson has no proposal | [maintain.md](maintain.md) | maintenance is complete |
| You need to know which harness parts the project uses, or where they live | [parts.md](parts.md) | you found the part |
| You judge a requirement, epic or change, or answer about goals, scope, priority, risk, impact, trade-offs or done | [INTENT.json](INTENT.json), read through the intent-modeling skill's query script | the related intents, constraints and exclusions and their paths are found |
| None of the above | nothing in `harness/` | — |
