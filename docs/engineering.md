# Engineering conventions

Automated gates and review conventions are identified below. Each automated concern has one
owning tool; UI and module-design conventions also require review.

## When checks run

| Stage | What runs | Time |
|---|---|---|
| Editor | Biome (format and lint as you type), `.editorconfig` | instant |
| Commit ([lefthook.yml](../lefthook.yml), installed by `pnpm install`) | Biome on the staged files; gitleaks on the staged changes (skipped with a notice when gitleaks is not installed); commitlint on the message | about 1 s |
| Local `pnpm check` | Ordered checks listed below | a few minutes |
| Push ([lefthook.yml](../lefthook.yml)) | `pnpm check`, then `pnpm replay` and `pnpm faults`, all with `MODEL_MODE=scripted`; a failure stops the push. Bypassing it (`git push --no-verify`, `LEFTHOOK=0`) needs the owner's approval | a few minutes |
| CI ([.github/workflows/check.yml](../.github/workflows/check.yml)) | Project checks plus replay, faults, experiment commands, dependency audit and secret scanning; Linux and Windows jobs follow the workflow | a few minutes |

`pnpm check` runs, in order:

```
lint → lint severity → workspace-lint → typecheck → API snapshot → boundaries → architecture graph → protected files → docs → lessons and registry → domain check → vocabulary → comments → knip → duplication → test
```

## One owner per concern

| Concern | Owner | Deliberately not used for it |
|---|---|---|
| Formatting | Biome formatter, `.editorconfig` | — |
| Readability, complexity, naming, promise handling | Biome | typescript-eslint, Oxlint |
| Types and declared APIs | TypeScript | `noUnusedLocals` / `noUnusedParameters` (Biome owns unused code) |
| Dependency direction, cycles, package entries | dependency-cruiser | Biome `noImportCycles` (it missed type-level cycles that dependency-cruiser found) |
| Architecture picture | dependency-cruiser, generated into [architecture-graph.md](architecture-graph.md) | hand-drawn diagrams |
| Unused files, exports and dependencies | knip | dependency-cruiser `no-orphans` |
| Copy-paste | jscpd | SonarQube or Qlty duplication |
| Workspace manifests | sherif | — |
| Commit messages | commitlint ([commitlint.config.mjs](../commitlint.config.mjs)) | — |
| Secrets | gitleaks | — |
| Tool versions | [mise.toml](../mise.toml) for Node and gitleaks, used locally and in CI; `packageManager` in `package.json` for pnpm | `actions/setup-node` versions, `.nvmrc` |
| Protected files | [eval/materials.lock.json](../eval/materials.lock.json), [.claude/settings.json](../.claude/settings.json), [CODEOWNERS](../.github/CODEOWNERS) (see below) | — |
| Document inventory and local inline links/headings | `pnpm docs:check`; ownership and lifecycle in [harness/README.md](../harness/README.md) | Semantic accuracy and external URLs require review |
| Retired terms | `node scripts/check-vocabulary.mjs` (config in `lint/vocabulary.json`; terms owned by [GLOSSARY.md](../GLOSSARY.md)) | Terms the check cannot match mechanically are listed under `reviewOnly` and need review |
| Vulnerable dependencies | `pnpm audit` (`pnpm security`) | — |

The vocabulary check fails `pnpm check` when a retired term appears in current documents or source. Third-party names such as `@vitejs/plugin-react` and Biome `plugins` are allowed, and frozen text (evidence, snapshots, archive, git history) is exempt.

Run `mise install` once to get the pinned Node and gitleaks; without gitleaks the commit-time
secret scan is skipped with a notice and CI still runs it.

## Protected files

The PRD (`harness/prd.md`) and everything under `domains/*/materials/` (policy, rules, test cases,
screening samples, mock data) are source material, not code: an agent must not reshape them to
make a check pass. Three layers, each catching what the previous one cannot:

| Layer | What it does | Covers |
|---|---|---|
| Agent | `.claude/settings.json` denies Claude Code edits to these files, the lock and the protection config itself | the PRD and every file under `domains/*/materials/`, `rules.json` included; the owner edits Jev questions in it or grants a session permission |
| Check | `pnpm check` (and so CI) fails when a protected file no longer matches its hash in `eval/materials.lock.json`; an approved change is recorded with `pnpm materials:lock`, run by a person | all protected files, including `rules.json` and changes made through the shell |
| Merge | `CODEOWNERS` assigns these paths to the owner | effective once branch protection on `main` requires review from code owners |

## Conventions and where they are enforced

| Convention | Why | Enforced by |
|---|---|---|
| File names are kebab-case; React components may be PascalCase | One predictable way to find a file | Biome `style/useFilenamingConvention` ([biome.json](../biome.json)) |
| A package's public API is its `index.ts`, listing named exports; no `export *`, no other re-export files | The entry shows exactly what a package offers; internals can change freely | Biome `performance/noReExportAll`, `performance/noBarrelFile` (allowed only for `packages/*/src/index.ts`) |
| Nothing is exported, depended on or kept that nobody uses | Dead code costs reading time and hides the live paths | knip with `includeEntryExports` ([knip.json](../knip.json)); the domain contract's entry exports are its public API, and `apps/agent` keeps `@durable-jev/domain-logistics`, which it imports by name at run time |
| Deep modules and clear seams: design modules with a small interface and real behaviour behind it using the `codebase-design` skill; no pass-through layers; each module performs only its own essential job and adds no defensive fallback logic for another module's bugs | A pass-through layer adds a name to learn with nothing to gain; cross-module fallbacks hide defects and blur ownership | Review; the size limits below keep modules from sprawling instead |
| Complexity follows module depth: cognitive complexity at most 15 in deep modules (the rule-core packages `rule-engine`, `agent-core`, `domain-contract`, `model-providers`, `agent-harness`, `agent-transport`, `human-tasks`, `store`) and at most 10 elsewhere; at most 100 lines per function (tests exempt) and 500 per file (blank lines not counted, generated API snapshots exempt); no nested ternaries, no reassigned parameters. Code within the limits is not split for its own sake; when reducing excessive complexity, decompose architecturally into balanced responsibilities (e.g. 10+10) rather than carving off a trivial helper to clear a threshold (e.g. 19+2) | A deep module hides real work behind a small interface and may hold denser logic; shallow code stays simple, and superficial splits preserve the real complexity | Biome `complexity/noExcessiveCognitiveComplexity`, `complexity/noExcessiveLinesPerFunction`, `style/noExcessiveLinesPerFile`, `style/noNestedTernary`, `style/noParameterAssign` plus review; files over a limit before 2026-12-10 keep the earlier ceiling through the per-file overrides at the end of [biome.json](../biome.json), which may only shrink |
| Structure explains itself (Interpretable Context Methodology): treat folder names, directory layout, file names, relative paths and code identifiers (especially under `packages/`) as one unified solution context with crisp, unambiguous semantics—no vague or overlapping near-synonyms. Minimize architectural logistics distance inside and across modules so an agent locates the right context from the path without reading the file | Names, relative paths and locality are read before any code; they replace explanatory comments and cut cross-file navigation cost | Review; kebab-case file names, naming conventions and dependency boundaries are checked by the rows above and below |
| Promises are awaited or explicitly fire-and-forget (`void`) | A forgotten promise loses its error | Biome `nursery/noFloatingPromises`, `nursery/noMisusedPromises` |
| Every lint rule is off or error; no warning or info diagnostic is tolerated | A tolerated diagnostic becomes noise nobody reads | `biome check --error-on-warnings`, and [scripts/check-lint-severity.mjs](../scripts/check-lint-severity.mjs) for rule levels and diagnostics below error, which that flag lets through |
| Code carries no comments; text goes into names, types, tests or an owned document. Allowed: JSDoc in `packages/domain-contract/src` (the public domain contract), and tool directives (`biome-ignore`, `@ts-expect-error`, `/// <reference>`, `@vitest-environment`) | Comments go stale and fill agents' context | [scripts/check-comments.mjs](../scripts/check-comments.mjs) over TS/JS/CSS; existing comments are listed in [lint/comment-baseline.json](../lint/comment-baseline.json), which may only shrink |
| Dependencies point inward: packages never import apps, tools, the eval runner or spikes; apps never import each other | Composition happens at the edges; the core stays reusable | dependency-cruiser `packages-stay-inward`, `apps-are-independent` ([.dependency-cruiser.cjs](../.dependency-cruiser.cjs)) |
| The pure core (`contracts`, `rule-engine`) does no IO | Rules evaluate the same everywhere and are trivially testable | dependency-cruiser `pure-core-does-no-io` |
| The investigation harness knows no business | It can host another agent's helper unchanged | dependency-cruiser `harness-knows-no-business` |
| Another package is imported only through its entry | Its internal files stay private | dependency-cruiser `only-through-package-entry`, plus each `package.json` `exports` map |
| No import cycles, type-only ones included | A cycle hides which module depends on which | dependency-cruiser `no-circular` |
| Production code never imports tests | Test helpers must not leak into runtime | dependency-cruiser `tests-stay-in-tests` |
| A behaviour package's public API states its types: every exported function and public method declares parameter and return types | The API reads without following inference | TypeScript `isolatedDeclarations` in [tsconfig.declared-api.json](../tsconfig.declared-api.json), used by agent-core, agent-transport, agent-harness, human-tasks, store, model-providers, service-kit |
| No name shadows an outer one; variables, functions and types follow camelCase / PascalCase (object and type property names may mirror external data) | A reader never has to work out which of two same-named things is meant | Biome `suspicious/noShadow`, `style/useNamingConvention` |
| The architecture diagram matches the code | A diagram that can drift misleads | `pnpm architecture` generates [architecture-graph.md](architecture-graph.md); `pnpm check` fails when it is stale |
| Commit messages are Conventional Commits; the scope is the workspace package that changed or a cross-cutting area | History says what each change touched | commitlint, at commit time and on every pull request |
| No secret is committed | Keys in history cannot be taken back | gitleaks at commit time and over the whole history in CI |
| Package boundaries are real: a package can only use what it declares | Undeclared imports would break builds elsewhere | TypeScript project references and pnpm's strict `node_modules` |
| Strict types everywhere, tests and the console included | Types are the first reviewer | `pnpm typecheck`: `strict`, `noUncheckedIndexedAccess`, `noImplicitOverride`, `noImplicitReturns`, `noFallthroughCasesInSwitch` ([tsconfig.base.json](../tsconfig.base.json)) |
| No detected production clones across TS/TSX, CSS and maintenance JavaScript | Duplicates drift apart; shared logic gets one owner | jscpd, `threshold: 0`, minimum 50 tokens; scans packages, domains, apps, tools, the eval runner and scripts; tests and generated/dependency files excluded ([.jscpd.json](../.jscpd.json)) |
| Workspace manifests are consistent: one version per dependency, sorted dependencies, no empty sections | Version drift between packages causes subtle bugs | sherif |
| Formatting: 2 spaces, single quotes, no semicolons, 100 columns, LF | No formatting debates or diffs | Biome formatter, [.editorconfig](../.editorconfig), [.gitattributes](../.gitattributes) (LF on checkout on every OS) |
| Works on Windows: file paths from `import.meta.url` go through `fileURLToPath`, and package scripts use no Unix-only shell syntax | `.pathname` gives `/D:/...` on Windows; `VAR=x cmd` does not run in cmd | Biome plugin [lint/no-url-pathname.grit](../lint/no-url-pathname.grit); `shellEmulator: true` in [pnpm-workspace.yaml](../pnpm-workspace.yaml); the Windows CI job |
| PRD, policy, rules and test materials change only with the owner's approval | Agents must not reshape the source material to pass a check | the three layers under Protected files |
| UI design system and skills: any design, UI, layout or UX work consults the `ui-ux-pro-max` skill and the installed `@ui-sdk/react` guidance, using one unified design system and one icon system | Purposeful, cohesive visual craft without ad-hoc components or mismatched icon sets | Review |
| Restrained UI copy: express hierarchy and importance through visual guidance and layout emphasis rather than prose; inline explanatory text is an anti-pattern. Place necessary explanations inside structured info-icon tooltips instead of exposing them on the surface | Keeps screens scannable and lets layout carry meaning instead of wall-of-text captions | Review |
| Visual alignment, blur-test hierarchy and smooth motion: align regions along consistent invisible alignment lines so primary and secondary information remain locatable even when blurred past legibility; use expressive, smooth, jank-free transitions and animations while respecting reduced-motion preferences | Visual focus and fluid motion guide attention without clutter or stutter | Review |
| Every small label in the console is one of four kinds from [chips.tsx](../apps/web/src/components/chips.tsx): Badge (a status, filled), Chip (an identifier, monospaced), entity chip (a role or agent, in its colour, clickable to switch or open), Tag (a category or count, neutral). They share one height and baseline | A reader learns the four looks once, and labels line up wherever they meet | Review; the components are the only place these classes are written |
| Every button, input and select follows one size scale: 28 px high (24 px for small) with 13 px text, set by the `--control-*` tokens in [styles.css](../apps/web/src/styles.css). Chips, graph nodes and text links keep their own sizes | Controls line up in any row, and the console stays compact on a projector | Review; buttons take a class (`secondary`, `small`, `danger`, `primary-action`), never their own height |
| Shared spacing comes from `--space-*` and `--panel-inset`; panel headings share the control-height centre line, and drawer fields share `--detail-label-width`. Keep each component's styles together in [styles.css](../apps/web/src/styles.css) | Invisible alignment lines stay consistent across panels and detail sections; long labels wrap instead of moving the value column | Review; refine the shared tokens and owning selector rather than adding a later override |
| Each colour means one thing: status colours for rule results, purple only for a result a change made invalid, teal and rose for a selected rule's upstream and downstream, and agents and roles in colours of their own. The graph legend says what each one means | The audience reads a colour the same way wherever it appears | Review; new meanings get a new token and a legend entry |
| Common actions (close, reset, add, skip to the end, restore the layout) are icon buttons drawn from [icons.tsx](../apps/web/src/components/icons.tsx) through `IconButton`; the action's name is its tooltip and accessible name, and nothing beside it repeats what it does | Familiar icons need no words, which keeps headers and panels compact | Review |
| The console does not explain how to use itself in captions; what a colour or mark means is in the legend, and how to present is in the demo guide | Captions crowd the screen the audience watches | Review |
| The console meets WCAG 2.2 AA: text contrast 4.5:1 and control borders 3:1 in light and dark themes, visible keyboard focus, every action reachable by keyboard (Escape closes a drawer), click targets at least 24 px, live captions announced, no motion when the system asks for reduced motion | Presenters and viewers read it on projectors and screens of every quality; some use a keyboard or a screen reader | The colour tokens in [apps/web/src/styles.css](../apps/web/src/styles.css) were checked pair by pair; an axe-core audit of overview, rule detail, agent card, timeline, the order form and the open legend in both themes reported no violations, except target size for rule nodes while the whole rule graph is zoomed out to fit the screen. Manual, not in CI: re-run it after changing colours or adding controls |
| Each project's build info stays in its `dist/` | Deleting `dist/` must force a rebuild | `tsBuildInfoFile` in each `tsconfig.json` |

Deliberately off:

- `exactOptionalPropertyTypes`: almost every violation was passing `undefined` to an optional
  field of an external library (`fetch`, the Jev SDK, pi-ai, Zod output); satisfying it would add
  conditional spreads that make the code harder to read.
- `isolatedDeclarations` for contracts, rule-engine and the logistics domain: their public types come from
  Zod schemas, and the schema is already the explicit declaration; restating it as interfaces or
  Zod generics would read worse.
- Biome `noMagicNumbers` (most hits are timeouts and test data), `useExportsLast` (layout churn)
  and `useSimplifiedLogicExpression` (rewrites are not clearer).
- TypeScript `noUnusedLocals` / `noUnusedParameters` and `noPropertyAccessFromIndexSignature`:
  Biome already reports unused code, and the index-signature rule is style noise here.

## Review self-check

Ask these yes/no questions against the diff and running UI before accepting a change:

- **Deletion test:** If this module or wrapper is deleted, does complexity reappear across callers rather than vanish?
- **Real seam:** Does every new interface/abstraction have at least two real adapters or variation axes?
- **No cross-module fallback:** Is the module free of defensive fallbacks, silent defaults or duplicate validation compensating for another module's bugs?
- **Balanced split:** Where complexity was reduced, was it split into balanced responsibilities (e.g. 10+10) rather than carving off a trivial helper (e.g. 19+2)?
- **Path as context (ICM):** Without opening files, do folder names, relative paths and exported names unambiguously tell what each module owns, with no overlapping near-synonyms and low cross-directory navigation distance?
- **Zero comments:** Outside allowed JSDoc and tool directives, is the code readable purely from paths, names, types and tests?
- **Blur test & alignment:** When blurred past legibility, are primary content, status and actions immediately locatable along consistent invisible alignment lines?
- **Restrained copy:** Is the UI free of inline explanatory prose, with necessary explanations tucked into structured info-icon tooltips?
- **Unified UI stack & smooth motion:** Do all interactions use `@ui-sdk/react`, all styles use the design system tokens, all icons come from one icon system, and all transitions stay smooth and honour reduced-motion?
