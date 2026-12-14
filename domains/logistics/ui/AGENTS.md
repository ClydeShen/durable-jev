# Working on the Logistics UI

The Logistics UI (`@durable-jev/domain-logistics-ui`) is the domain UI for order entry, role workspaces, human tasks, proposal decisions, order release, and simulated order events.

## Read first

1. [src/contracts.ts](src/contracts.ts) — frozen slot interfaces (`EntrySlotProps`, `RoleWorkspaceProps`, `TaskFormProps`, `CaseActionsSlotProps`, `ActionExecutor`).
2. [src/styles.css](src/styles.css) and `src/components/ui/` — Tailwind v4 design tokens and `@ui-sdk/react` primitives.
3. [../src/vocabulary.ts](../src/vocabulary.ts) and [../materials/rules.json](../materials/rules.json) — declared roles and `humanGate` rules (`R13`, `R20`, `R21`, `R22`, `R34`, `R35`, `R39`, `CUST-MEDI-5`).
4. [../../../packages/agent-client/src/index.ts](../../../packages/agent-client/src/index.ts) — shared HTTP client (`createAgentClient`), labels, and entry-form helpers.

## Frozen files (do not edit in Wave 3)

`package.json`, `tsconfig.json`, `src/contracts.ts`, `src/session.tsx`, `src/actions.ts`, `src/data.ts`, `src/shell.tsx`, `src/styles.css`, `src/main.tsx`, `src/lib/cn.ts`, `src/components/ui/**`.

## Steps and outputs

1. **Order entry (`src/entry/`)**: implement `OrderEntry` directly in `src/entry/index.tsx` (no barrel re-export) using `EntrySlotProps`, `client.entryForm()`, `client.submitEntry()`, and `executor.run(...)`. Preserve draft edits on refusal.
2. **Role workspaces & task forms (`src/roles/<role-id>/workspace.tsx`, `src/tasks/`)**: implement all six declared `kebab-case` role workspaces exporting `Workspace`, update `src/tasks/default.tsx`, and add `src/tasks/<rule-id>.tsx` exporting `TaskForm` only for `humanGate` rules needing specialized controls (import any new `src/tasks/<rule-id>.tsx` in a `.test.ts` file so `knip` sees `TaskForm` consumed). Submit via `client.decide()` and `executor.run(...)`.
3. **Order actions (`src/case-actions/`)**: implement `CaseActions` directly in `src/case-actions/index.tsx` (no barrel re-export) for proposals, completion (`domain.completion`), scripted revisions, and scripted business incidents. Never include reset or fault-injection controls.

## Conventions

- **Controls & styling**: use `@ui-sdk/react` via `src/components/ui/` and semantic theme tokens in `src/styles.css`. Never import `@ui-sdk/core/web.css`.
- **Icons & copy**: render SVG icons only through `Icon` (`src/components/ui/icon.tsx`). Keep UI copy terse; place explanations inside `InfoTooltip` rather than inline prose.
- **Vocabulary & naming**: use `kebab-case` file names, zero comments, cognitive complexity <= 10, zero retired terms from `GLOSSARY.md` and `../GLOSSARY.md`, and never evaluate rules client-side.
- **Verification**: `pnpm build`, `pnpm check` (includes `layout.test.ts`, `knip`, `jscpd`, `check-comments`, `check-vocabulary`), `MODEL_MODE=scripted pnpm replay`, and `MODEL_MODE=scripted pnpm faults`.
