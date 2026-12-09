# Doctor

Answer two separate questions:

1. **Do the parts in use work?** Find problems in what the project relies on now.
2. **What would help next?** Suggest at most one item: an addition, a change or a removal. An unused checklist item is not a problem.

**Unchanged** means no change to files, Git data, settings, dependencies, reports or external systems. Output that Git ignores, such as a cache or build output, may change. Report each such change.

## Read-only rules

- Use commands that cannot change the project state. For Git, use `git --no-optional-locks`, because an ordinary `git status` can update the index.
- Run a check, test or build only if it changes nothing except ignored output. Give any other check the verdict `not checked: outside scope`.
- Use the installed dependencies. Give a check with a missing dependency the verdict `not checked: tool missing`.
- Read a tracker or CI only when the check needs it and you already have access. Send project content to no outside service.
- Run `node harness/scripts/loop-check.mjs` if it exists ([loop-check](../assets/loop-check.mjs); `--help` shows flags, TSV output, and exit codes). It is read-only. If it does not exist, report that. Report each error as `problem`, and put each signal in the **Signals** section of the report.

## 1. Find the parts in use

1. Read `harness/parts.md`. If it does not exist, use the project's instructions and current connections.
2. Find other parts that the project uses, such as connected checks, rules, hooks and gates. If a part is in use but not listed, include it. If `harness/parts.md` should list it, report this difference as a problem.
3. If the user names a target, select only that part and the parts that it needs. If the target is not in use, say so. Go to item 4. Otherwise, select every part in use.
4. Read the [checklist](checklist.md). Find the condition for each selected part. If it has no checklist item, use its stated purpose.
5. Take a snapshot of the state outside the project: changed paths with hashes, the Git commit, branches, tags and the index hash. Omit the Git data if the project does not use Git.

**Done when** each part in use is selected or is outside the user's target, each selected part has a condition, and the starting snapshot exists.

## 2. Check each part in use

Check these stages in order for each selected part. Skip a stage only when it cannot apply, and state why.

1. **Exists:** find the file, command, setting or rule.
2. **Connected:** follow each link and call from its starting point to the actual check or record. Look for checks that can be skipped, ignored errors, and commands that pass when a tool is missing.
3. **Works:** if the check command is selected or needed, run it under the read-only rules. The [proof method](proof.md) adds temporary errors to files. Use it for a selected check or connection only if the user agrees to that temporary change. Otherwise, give the red-green proof the verdict `not checked: needs approval`. You may reuse evidence only if you confirm that the check, its configuration and its tool versions are unchanged. Say when you reuse evidence.
4. **Makes sense:** use evidence to judge each question that applies to the selected parts:
   - Does the glossary explain the special terms in INTENT?
   - Does another project record show a way to reach each INTENT outcome? If not, report a question, not a proved problem.
   - Does INTENT contain only stable meaning?
   - Are rules, checks, terms and records current, consistent and free of repeats?
   - Does each line of the entry point meet **Always-loaded instructions** in the [writing rules template](../assets/writing-rules.md)? Report each line that repeats another file, copies what one look shows, or points without a clear case.
   - Does each rule say when it applies and how it is checked?
   - Is each lesson, rule and check still useful?
   - Does `harness/registry.md` match the configuration in both directions? For ESLint, run `npx eslint --print-config <file>`; for another tool, use its equivalent. Report each check without an entry and each entry without a check.
   - Do two entries cover the same class? Is a text rule fully covered by a proved check?
   - Does each `recurring` lesson have a change waiting in the working tree, or a reason to wait? Has a `strong` lesson's class happened again?
   - Does function evidence show the result that a user or caller sees?

Judge the project's rules, checks, hooks and lessons. Report a failing product test as a product failure, and diagnose the test tool separately.

**Done when** every stage that applies to every selected part has a [verdict](../SKILL.md#terms).

## 3. Give each part one verdict

Use the first verdict that applies:

| Verdict                  | Use when                                                                                      |
| ------------------------ | --------------------------------------------------------------------------------------------- |
| `problem: <what>`        | Evidence shows that it is absent, disconnected, ineffective, outdated, conflicting or unclear |
| `not checked: <blocker>` | A stage that applies has missing or unclear evidence, or could not run safely                 |
| `proved`                 | Every stage that applies has current evidence                                                 |

If a part has the verdict `problem`, also report each stage that was not checked.

**Done when** each selected part has one verdict and its reason.

## 4. Review coverage and choose one next item

1. If the user did not name a target, compare the project's current needs with the checklist items that are **not in use**. Put each one under **could help now**, with its reason, or **no known need now**. These are suggestions, not results. If the user named a target, compare only checklist items that relate to it.
2. If a serious problem needs action now, choose it.
3. Otherwise, choose a problem in a part in use before an addition.
4. If the main risk was not checked, choose the missing check before an addition.
5. Otherwise, compare each item that could help now. The item may be an addition, a change or a removal. Score each value from 0 to 3:
   - **Need:** 0 means that the problem is not expected. 3 means that it repeats or affects current work.
   - **Harm:** 0 means no real harm. 3 means serious harm or harm that is hard to reverse.
   - **Cost:** 0 means almost no work to add and maintain. 3 means a high lasting cost.
6. Choose the highest `Need + Harm - Cost`. If there is a tie, choose more harm. If there is still a tie, choose less cost. If no action is useful, say so.

Choose the action that owns the next item:

| Finding                                                             | Next action                                                  |
| ------------------------------------------------------------------- | ------------------------------------------------------------ |
| Useful addition, absent or disconnected part, or changed conditions | `setup`                                                      |
| Ineffective check, repeated lesson, outdated rule or conflict       | `retro`                                                      |
| Surplus or removal: covered text, overlap, `review-due` entry       | `retro`                                                      |
| A rule whose upstream changed: `upstream-changed`                   | `retro`                                                      |
| Unclear, outdated or unchecked intent                               | The user                                                     |
| Wrong dependency or order in an epic                                | `to-epic` if available. Otherwise, a tracker task            |
| Missing evidence                                                    | The missing check, with the access or approval that it needs |
| Product failure                                                     | Normal product work                                          |

**Done when** each checklist item in this step's scope that is not in use is under one coverage heading, and you have chosen one next item or stated that no action is useful.

## 5. Confirm and report

1. Compare the current project state with the snapshot.
2. If the state changed, report each difference. Give its cause if there is evidence, or say "unknown". Ask before any cleanup in the project.
3. Report in this order:
   - one sentence with the result for the parts in use;
   - the next item, its reason, evidence, action and the person who can approve it; name retro for each `recurring` lesson or `recurred-after-prevention` signal. This is the report, not a notice;
   - **Signals**: write in the report only: lesson signals (`threshold-reached`, `recurred-after-prevention` or newly noticed problems) in the lesson format of [capture](../assets/capture.md), and registry or policy signals (`review-due`, `upstream-changed`, `over-budget`, `exception-expired`) as registry findings;
   - **Parts in use**, grouped by verdict. Put problems and parts that were not checked first;
   - **Coverage**, brief and separate from the verdicts;
   - reused evidence and other limits.

Give one verdict per part, and state the limits.

**Done when** every selected part is in the report, coverage is separate from the verdicts, the state comparison is reported, and the project is unchanged or each difference is listed.
