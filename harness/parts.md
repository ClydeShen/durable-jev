# Parts in use

This list is the source for which harness parts this project relies on. Update it in the same approved change that adds, changes or removes a part.

| Part | Location or command | Evidence or review |
|---|---|---|
| Entry point | [AGENTS.md](../AGENTS.md) | owner review |
| Harness router | [harness/AGENTS.md](AGENTS.md) | owner review |
| Document register and link check | [harness/README.md](README.md), `pnpm docs:check` | [R-0012](registry.md#r-0012-documents-and-vocabulary) |
| Shared terms | [GLOSSARY.md](../GLOSSARY.md), [GLOSSARY-MAP.md](../GLOSSARY-MAP.md), `domains/*/GLOSSARY.md`; `scripts/check-vocabulary.mjs` | [R-0012](registry.md#r-0012-documents-and-vocabulary) |
| Code conventions (rule text) | [docs/engineering.md](../docs/engineering.md) | owner review |
| Daily capture rule | [harness/rules/capture.md](rules/capture.md) | owner review |
| Lessons | [harness/lessons.md](lessons.md) | owner review |
| Registry | [harness/registry.md](registry.md) | owner review |
| Lesson and registry scan | `node harness/scripts/loop-check.mjs` | passes 2026-12-10 |
| Check command | `pnpm check` | [registry](registry.md) entries R-0002 to R-0013 |
| Commit hooks | `lefthook.yml` pre-commit and commit-msg, installed by `pnpm install` | [R-0008](registry.md#r-0008-lint-and-format), [R-0014](registry.md#r-0014-commit-messages-and-secrets) |
| Final gate | `lefthook.yml` pre-push; CI `.github/workflows/check.yml` | [R-0001](registry.md#r-0001-pre-push-gate), [R-0015](registry.md#r-0015-ci-gate) |
| Agent permissions | `.claude/settings.json` | [R-0003](registry.md#r-0003-protected-materials-for-agents) |
| Delivery manifest | `pnpm manifest`, git-ignored `harness/manifest.jsonl` | [AGENTS.md](../AGENTS.md) |
| Installed delivery skills | `.agents/skills/`, `.claude/skills/`, `skills-lock.json` | use-only, [AGENTS.md](../AGENTS.md) |
| Project intent | [harness/INTENT.json](INTENT.json) | owner confirmed 2026-12-10 |
