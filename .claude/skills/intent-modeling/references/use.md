# Use INTENT

Reason with INTENT to predict what a request or change needs: the intent behind it, the limits that still hold, what comes next and what it will affect. A requirement, plan or ticket to verify is one such request. Leave INTENT unchanged on this path.

## 1. Load the related model

1. Find INTENT through the project's agent instructions. If they give no path, look for `harness/INTENT.json`, then `INTENT.json` at the root. If several files exist, ask the user which one is current.
2. If there is no INTENT and the request needs one, follow [model](update.md) for only the intents this request touches, then return here.
3. Run `check`. Use only the parts without errors, and report the rest.
4. Run `query` with the IDs the request names and its key terms. Run `trace` on each rule the request changes or relies on.

**Done when** you have the `paths` for the request and know which entries you can rely on.

## 2. Anchor the request

1. Play back the request: the problem, the outcome, the limits and the proposed solution. A request for a feature or change is itself a proposed solution.
2. List the different intents the request could be serving and match them against the model's problems and intents.
3. A request with no anchor is a new intent or a solution without one: say so, and follow [model](update.md) if the user wants to record it.

**Done when** the request maps to intents with evidence, or each open candidate comes with the question that tells the candidates apart.

## 3. Look in each direction

Read the `paths` from `query` and `trace`. Each finding names the entry IDs and the path that produced it. A finding the paths do not show is your own inference: mark it **inferred**. Missing information is **unknown**, not false. Give each finding the weakest provenance among the entries it uses.

1. **Up, the real intent:** which intent and actor the request serves, and which problem the chain ends in. A requirement that serves only one of several intents a problem has, or an intent the model does not hold, is a finding.
2. **Sideways, what still holds:** every constraint that applies, with its `predicate` and `boundaries`; exclusions and retired entries, matched by meaning, not wording; trade-offs and their `precedence`; `achieved` intents the request could undo. A derived rule changes only through its root: name the root and its origin.
3. **Down, what comes next:** `untested` or `broken` assumptions the request relies on; `open` obstacles that could defeat it; the derived rules, code locations and checks that change with it; the `signal` that will show the intent is achieved. For a requirement with acceptance examples, check that each example observes that signal; for a goal without one, achievement cannot be verified; for a quality, judge only the direction.

**Done when** each direction has its findings with IDs and paths, or is marked unknown.

## 4. Act or report

When the request is consistent with the model and its blast radius is small, do the work and mention the findings in one line. Report before you act when it conflicts, reaches far or needs the user's decision. Use the format the user or a calling tool asks for. Otherwise report:

1. One line with exactly one verdict:
   - **conflicts:** it breaks a constraint, changes a derived rule without its root, revives an exclusion, relies on a `broken` assumption or undoes an `achieved` intent;
   - **needs your decision:** it serves no recorded intent, relies on an entry that is stale or contradicted by newer evidence, or meets a trade-off without precedence. Evidence never overrides a recorded decision by itself;
   - **cannot be verified:** it serves an intent, but its acceptance examples cannot show the intent is achieved;
   - **fits:** none of the above.
2. Only the findings that did not pass, one sentence each, with IDs.
3. The smallest change to the request, with the rules and checks that change with it, and what comes next. Ask a question only with the verdict **needs your decision**: the one question whose answer settles it.

If everything passes, give only the first line and what comes next. If the mismatch comes from execution feedback, follow [maintain](intent-check.md).

**Done when** the user has the verdict with every finding that did not pass, or the work is done and its findings are reported in one line.

## 5. Offer what the work taught

At the end of the task, list the evidence the work produced that INTENT does not yet hold: an assumption tested, an obstacle found or resolved, a signal observed, a decision the user made in passing, or a prediction the outcome refuted. Offer them together as one proposed edit and follow steps 4 and 5 of [model](update.md). Without such evidence, say nothing.

**Done when** each piece of new evidence is offered as one batch, or there is none.
