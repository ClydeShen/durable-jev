# Writing and validating a domain

For agents and people who add a domain to the rule core. Words follow [GLOSSARY.md](../../GLOSSARY.md).
A domain is one industry's complete contribution: policy, rules, facts, evaluators, tools, roles,
agents and presentation. Logistics is the first domain; motor insurance is the second.

## The types are the truth

This guide is a map; the contract types are the manual. When this text and a type disagree, the
type wins and this text is a defect.

- [`domain-contract.api.d.ts`](domain-contract.api.d.ts): every public declaration in one generated
  file, with JSDoc stating limits, defaults, failure modes and an example. Read it first.
- [`src/define-domain.ts`](src/define-domain.ts): `DomainDefinition` and its parts.
- [`src/define-evaluator.ts`](src/define-evaluator.ts) and [`src/define-tool.ts`](src/define-tool.ts).
- [`src/registry.ts`](src/registry.ts): `extensionPoints`, `evaluationKinds` and `ruleStatuses`,
  each declared once. The sections below follow it; a test fails if one is missing here.
- [`src/validate-domain.ts`](src/validate-domain.ts) and [`src/domain-issue.ts`](src/domain-issue.ts):
  what is checked and the shape of every error.

A domain imports only `@durable-jev/domain-contract`. It never imports another domain or a rule-core
package; other domains reach it only through its agents.

## Concept

The rule core evaluates cases against rules. A domain supplies everything that is about the
industry:

1. A **policy** in the domain's own words, and the **rule pack** derived from it.
2. **Facts**: typed business data per case, read by the rules.
3. Each rule has one **evaluation kind** that decides how it gets its result.
4. **Evaluators** and **tools** as code, **agents** that own the rules, **roles** that decide
   human gates, **cases**, and **presentation** data for the console.

The runnable minimal example is [`src/test-fixtures/minimal/`](src/test-fixtures/minimal/): read its
`src/index.ts` beside this guide. It is a motor-claim domain of three rules.

## Steps

1. **Lay out the folder** `domains/<id>/` (kebab-case id, package `@durable-jev/domain-<id>`):

   ```
   domains/insurance/
     package.json            name @durable-jev/domain-insurance, "type": "module", built entry in exports
     src/index.ts            export default defineDomain({ ... })
     src/evaluators/<id>.ts  one file per evaluator; file name = evaluator id
     src/tools/<id>.ts       one file per tool; file name = tool id
     materials/              policy-v1.md, rules.json, policy-parameters.json, cases/
   ```

   Materials are protected source material: only their owner changes them. Write against them; do
   not edit them to make a check pass.
2. **Call `defineDomain`** in `src/index.ts` and make it the default export. It is a typed identity
   function; the compiler checks the whole definition.
3. **Write the rule pack** (`rulePack`), then the evaluators, tools, agents, cases and
   presentation, each in its section below.
4. **Build and check**: `pnpm build`, then `pnpm domain:check <id>`.

```ts
import { defineDomain } from '@durable-jev/domain-contract'

export default defineDomain({
  id: 'insurance',
  version: '0.1.0',
  name: 'Motor insurance',
  description: 'Settles motor insurance claims',
  materialsDirectory: fileURLToPath(new URL('../materials', import.meta.url)),
  vocabulary: { rootScope: 'claim', scopes: ['claim'], roles: ['reviewer'], invalidationTriggers: ['amount'] },
  caseSchema: claimSchema, // anything with parse(input); a zod schema works
  cases: { idPrefix: 'CLM', read: (file) => ({ data: claimSchema.parse(file) }) },
  factsOf: (claim) => ({ /* see facts */ }),
  agents: [ /* see agents */ ],
  evaluators: [],
  tools: [],
  presentation: { /* see presentation */ },
})
```

## Extension points

Each section is named after a key of `extensionPoints` in [`src/registry.ts`](src/registry.ts).

### `rulePack`

The domain's rules and policy parameters, read from its materials. Defaults: `rules.json` and
`policy-parameters.json` in `materialsDirectory` (change them with `DomainDefinition.rulePack`),
plus `<policyVersion>.md`, the policy text the rules come from, named in the parameters file.

- `policy-parameters.json`: `{ "policyVersion": "policy-v1", "parameters": { "autoApproveLimitCents": 50000 } }`.
- `rules.json`: `{ "ruleSetVersion", "rootScope", "rules": [...] }`. Each rule has `ruleId`,
  `version`, `title`, `owner` (a declared agent id), `scope` (one of `vocabulary.scopes`),
  `dependsOn`, `evaluation: { kind, ref }`, `unknownPolicy` (`block` or `escalateToHuman`),
  `inputPaths`, `parameters` (names that must exist in the parameters file) and
  `invalidationTriggers` (entity names from `vocabulary.invalidationTriggers`), plus the block that
  belongs to the evaluation kind (next section).
- Existing materials may use older names (`evaluator`, `semantic`, and an older name for the
  lookup-table kind); the validator reads both. Write new rules with `evaluation`, `judgement` and `lookupTable`.
- The rule pack is validated against `vocabulary`; the errors list the valid scopes, roles,
  triggers and agent ids.

### `facts`

A case's typed business data that rules read. `caseSchema` parses it; `factsOf(data, { materialsDirectory })`
builds the `CaseFacts`: `entityVersions` (one revision number per invalidation trigger),
`root: { scope, facts }`, `collections` (facts per part of the case, by scope), `selection` for
extension rules, and `context`, the named values expressions read. `factsOf` is pure: no database,
no clock.

```ts
factsOf: (claim) => ({
  entityVersions: { amount: 1 },
  root: { scope: { kind: 'claim' }, facts: { ...claim } },
  collections: {},
  context: { claim },
}),
```

An expression such as `claim.amountCents <= params.autoApproveLimitCents` reads `context.claim` and
the policy parameters. A name missing from `context` makes the rule `UNKNOWN`.

### `evaluators`

Deterministic code for rules of the `code` evaluation kind; see the `code` section. One file per
evaluator, `src/evaluators/<id>.ts`, built with `defineEvaluator`:

```ts
export const priorClaims = defineEvaluator({
  id: 'prior-claims', // equals evaluation.ref of every rule that uses it
  description: 'Passes when the policyholder has fewer than three claims this year',
  owner: 'intake', // a declared agent id
  migrations: [{ version: 100, name: 'claims', sql: 'CREATE TABLE claim_log (claim_id TEXT PRIMARY KEY);' }],
  create: ({ db }) => ({ facts }) => {
    const row = db.prepare('SELECT COUNT(*) AS n FROM claim_log').get() as { n: number }
    return { status: row.n < 3 ? 'PASS' : 'FAIL' }
  },
})
```

`create` runs once per agent start with an `EvaluatorContext`: `db` (the owning agent's database,
your migrations applied), `durable` and `materialsDirectory`. The returned function runs once per
rule evaluation, must give the same result for the same input and storage, and a throw becomes an
`ERROR` result. Number migrations from 100. Never import `better-sqlite3`; use the `SqlDatabase`
type.

`durable.once({ operationId, kind, request }, apply)` runs `apply` at most once per `operationId`
and returns `{ status: 'applied' | 'duplicate', result }`. Use it for an effect that must not
repeat when a rule is evaluated again, such as reserving capacity: the same id with the same
request returns the stored result without running `apply`; the same id with a different request
throws.

`materialRefs` is only for materials the owner keeps unedited, where a rule already says
`ref: "R29"`: the evaluator then also answers to that ref. New domains use plain ids and no
`materialRefs`; an alias must not equal another evaluator's id or alias.

### `tools`

Domain code an investigation calls to read evidence or to record a draft for a person to confirm.
One file per tool, `src/tools/<id>.ts`, built with `defineTool`. `mode` is `read` or `draft`
(idempotent). A tool never changes a case and never decides. `create(context)` is a factory, called
once per agent start with a `ToolContext` (`db`, `durable`, `materialsDirectory`); it returns the
function an investigation calls with `(args, scope)`. A `draft` tool records through
`context.durable.once` so a repeated call stores one draft. `description` is shown to the
investigating model: say what it returns and its limits. A tool is usable by an agent only if
listed in `AgentDeclaration.tools`. See the fixture's `src/tools/read-claim-notes.ts`.

### `agents`

Agents are durable, each owning part of the rules and the human tasks they raise. List them in
`agents`: `id` (kebab-case), `name`, `description`, `responsibilities`, optional `tools` (declared
tool ids) and `migrations` (tables only this agent uses). A rule's `owner` and an evaluator's
`owner` must be an agent id. The console shows `name`, `description` and `responsibilities` on the
agent's card.

```ts
agents: [
  { id: 'intake', name: 'Intake', description: 'Takes the claim', responsibilities: ['Checks the amount'] },
  { id: 'review', name: 'Review', description: 'Has a reviewer approve the claim', responsibilities: ['Raises the approval'] },
],
```

### `roles`

The roles of the people who decide human gates, declared in `vocabulary.roles` (camel case, such as
`claimsReviewer`). A `humanGate` step may require only a declared role; the error lists them.

### `cases`

Case files in `materials/cases/`, one per case, named `<idPrefix>-<digits>.json`, for example
`CLM-001.json`. `cases.read` turns the parsed file into `{ data, scriptedJudgements? }`;
`scriptedJudgements` are the answers a scripted judge replays for `judgement` rules, so a case runs
without a model. `caseSchema.parse` validates `data`; `factsOf` must accept it. Cases are
materials: add the case, do not edit existing ones.

### `presentation`

Data the console renders generically; a domain ships no UI code: `caseName` (singular, plural),
`fieldLabels` (label per path), `summaryFields` (paths for a case's summary row, each must be a key
of `fieldLabels`) and an optional `entryForm` (fields with `path`, `label`, `type` of `text`,
`number`, `date` or `choice`, `choices`, `required`).

## Evaluation kinds

Each section is named after a value of `evaluationKinds`. Each rule has exactly one; the rule's
`evaluation.kind` selects it and `evaluation.ref` names what it runs.

### `expression`

A deterministic predicate. Block: `"expression": { "passWhen": "<FEEL>", "observe": "<optional FEEL>" }`.
`ref` is the rule id. `passWhen` reads `context` names and `params.<name>`; list each parameter in
`parameters`. `observe` records a value that other rules may test with `observed`.

```json
{ "ruleId": "R01", "version": "1", "title": "Amount within limit", "owner": "intake", "scope": "claim",
  "dependsOn": [], "evaluation": { "kind": "expression", "ref": "R01" },
  "expression": { "passWhen": "claim.amountCents <= params.autoApproveLimitCents" },
  "unknownPolicy": "block", "inputPaths": [], "parameters": ["autoApproveLimitCents"],
  "invalidationTriggers": ["amount"] }
```

### `code`

Runs a domain evaluator. `ref` is the evaluator id (or one of its `materialRefs`) and must name a declared evaluator.
No other block. The evaluator returns `{ status, observed? }`.

```json
{ "ruleId": "R02", "version": "1", "title": "Not a repeat claimant", "owner": "intake", "scope": "claim",
  "dependsOn": ["R01"], "evaluation": { "kind": "code", "ref": "prior-claims" },
  "unknownPolicy": "block", "inputPaths": [], "parameters": [], "invalidationTriggers": ["amount"] }
```

### `lookupTable`

Reads the result from a fixed table: the rule's `mixing` block names two FEEL expressions,
`categories` and `qualifications`, and `rules.json` holds a top-level `mixingMatrix` of
`{ categories: [a, b], outcome: 'allowed' | 'forbidden' | 'requiresQualification', qualification? }`.
The categories a matrix may name come from `vocabulary.lookupTableCategories`. Logistics uses it for
cargo categories that may travel together; see its `rules.json` once it is a domain.

### `judgement`

Asks a judge one question and turns the answer into a status. Block `judgement`: `promptVersion`,
`question` (`{ kind: 'choice', text, options }` or `{ kind: 'noul', text }`), `state` (named
values the judge sees, as FEEL paths) and `passWhen`: `choiceIn`, `probabilityAtLeast`,
`probabilityAtMost` or `selectChoicesAtLeast`. A judgement is never a decision. Cases carry
`scriptedJudgements` so `pnpm domain:check` replays them; a missing script entry fails that case.

### `humanGate`

Waits for a person's decision or operation. Block `humanGate`: `taskType` (`APPROVAL` or
`OPERATION`), `steps` (one to three, each `requiredRole` from `vocabulary.roles` and an optional
`appliesWhen`), `mode` (`sequential` or `parallel`), `distinctActors`, `evidenceRequirements` and
`expiresAfterHours`. The rule is `WAITING_HUMAN` until the human task is decided. In
`domain:check` it stays pending; no one decides it.

### `combinator`

Combines other rules' results: block `combiner`, an expression tree of `ref`, `and`, `or`, `not`,
`ifThen`, `allOf`, `anyOf` over a scope, and `observed`. Every rule it names must be in `dependsOn`.

```json
{ "ruleId": "R04", "version": "1", "title": "Claim ready", "owner": "review", "scope": "claim",
  "dependsOn": ["R01", "R02"], "evaluation": { "kind": "combinator", "ref": "R04" },
  "combiner": { "op": "and", "of": [{ "op": "ref", "ruleId": "R01" }, { "op": "ref", "ruleId": "R02" }] },
  "unknownPolicy": "block", "inputPaths": [], "parameters": [], "invalidationTriggers": [] }
```

## Rule statuses

Every rule result has one status from `ruleStatuses`. `PASS`, `FAIL`, `NOT_APPLICABLE` and `ERROR`
are final. `UNKNOWN`, `BLOCKED_DEPENDENCY`, `WAITING_HUMAN` and `INVALIDATED` are pending: the rule
is waiting for an input, a dependency, a person, or a new evaluation after a change.

## Validate with `pnpm domain:check <id>`

```
pnpm build
pnpm domain:check insurance
```

It loads `domains/<id>`'s built entry (the default export), runs `validateDomain` with the folder,
then, when valid, submits every case to one in-memory agent per declared agent with a scripted judge.
Output is one line per issue, one per case, then the exit code:

```
ISSUE <contractType> <path> [rule <ruleId>] <CODE>: <message> (valid: <values>)
CASE cases/CLM-001.json ok PASS=1 FAIL=1 BLOCKED_DEPENDENCY=1
exit code 0
```

Exit code 0 means the domain is valid and no case has an `ERROR` result or threw. A case that
ends `FAIL` or waiting is not a failure: the cases show what the rules do.

Reading an issue: `contractType` is the type to read (`DomainDefinition`, `AgentDeclaration`,
`EvaluatorDefinition`, `ToolDefinition`, `DomainPresentation`, `RuleDefinition` or `CaseFile`);
`path` locates the value (`evaluators[1].id`, `rulePack.rules[R03]`); `code` is stable; the valid
values after `valid:` are what would have been accepted. Fix the first issue, rebuild, run again.

| Code | Meaning and fix |
|---|---|
| `NAME_NOT_KEBAB_CASE`, `DUPLICATE_ID` | Rename the id to lowercase words joined by hyphens; ids are unique per kind |
| `UNKNOWN_REFERENCE` | An owner or tool id is not declared; use one from `valid:` |
| `FOLDER_NAME_MISMATCH`, `PACKAGE_NAME_MISMATCH` | `id` equals the folder name; package is `@durable-jev/domain-<id>` |
| `MISSING_SOURCE_FILE` | Add `src/evaluators/<id>.ts` or `src/tools/<id>.ts` |
| `RULE_PACK_UNREADABLE` | A rules or parameters file is missing or is not JSON |
| `CASE_FILE_NAME`, `CASE_FILE_INVALID` | Name `<idPrefix>-<digits>.json`; the file must pass `cases.read`, `caseSchema` and `factsOf` |
| `UNKNOWN_SUMMARY_FIELD` | Add the path to `presentation.fieldLabels` |
| `UNKNOWN_EVALUATOR` | A `code` rule's `ref` is not a declared evaluator id |
| `MISSING_REFERENCE`, `UNDECLARED_DEPENDENCY` | A rule or expression names a rule that does not exist or is not in `dependsOn` |
| `EVALUATION_SHAPE`, `DOMAIN`, `SCOPE_MISMATCH`, `CYCLE` | The block does not match the kind; a scope, role, owner or trigger is outside the vocabulary; a scope or dependency is wrong |
| other, with a rule id | A rule-pack error from the rule core; `valid:` lists the allowed values |

If a case needs a change to the rule core, record it as a domain-contract defect; do not work around
it in the domain.
