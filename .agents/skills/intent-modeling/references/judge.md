# Verify a requirement

Check one requirement (an epic, feature, story, plan or ticket) against INTENT: does it serve the intent, can its acceptance examples show the intent is achieved, and is its scope right? Leave INTENT unchanged.

## 1. Load the related model

1. Find INTENT through the project's agent instructions. If they give no path, look for `harness/INTENT.json`, then `INTENT.json` at the root. If several files exist, ask the user which one is current.
2. If there is no INTENT, follow [model](update.md) for only the intents this requirement touches, then return here.
3. Run `check`. Use only the parts without errors, and report the rest.
4. Run `query` with the IDs the requirement names and its key terms.

**Done when** you have the related part of the model and know which entries you can rely on.

## 2. Find the intent behind the requirement

1. Play back the requirement: the problem, the outcome, the limits and the proposed solution. The requirement itself is a proposed solution.
2. List the different intents the requirement could be serving. Match them against the model's problems and intents.
3. Report when the requirement serves only one of several intents a problem has, or fits an intent the model does not hold.

**Done when** the requirement maps to intents with evidence, or each open candidate comes with the question that tells the candidates apart.

## 3. Answer the questions

Answer each question with entry IDs, or mark it **unknown**. Missing information is unknown, not false. Give each inferred answer the weakest provenance among the entries it uses.

1. **Serves:** which intent does it serve, and for which actor? Follow `contributesTo` upward.
2. **Achievement:** does each acceptance example observe the intent's `signal`? For a goal without a signal, report that achievement cannot be verified, and leave the signal for the user to define. For a quality, judge only the direction.
3. **Assumptions:** which assumptions on the chain does it rely on, and in which state? An `untested` one is a risk. Report an unrecorded assumption it needs as a proposal for the user.
4. **Scope:** compare it with every constraint that applies, including `predicate` and `boundaries`. For each rule it changes or relies on, run `trace`: a derived rule changes only through its root, so name the root and its origin, and list the rules and checks derived from it. Match it against exclusions and retired entries by meaning, not wording. If it revives an exclusion, quote the reason; only the user can reopen it. Does it undo an `achieved` intent?
5. **Trade-offs:** if it advances one intent at the cost of another, apply the recorded `precedence`. Without one, the user decides.
6. **Obstacles:** which `open` obstacles on the chain does it leave unhandled?

**Done when** each question has an answer with IDs or is marked unknown.

## 4. Report

Use the format the user or a calling tool asks for. Otherwise report in this order:

1. One line with exactly one verdict:
   - **conflicts:** it breaks a constraint, changes a derived rule without its root, revives an exclusion, relies on a `broken` assumption or undoes an `achieved` intent;
   - **needs your decision:** it serves no recorded intent, relies on an entry that is stale or contradicted by newer evidence, or meets a trade-off without precedence. Evidence never overrides a recorded decision by itself;
   - **cannot be verified:** it serves an intent, but its acceptance examples cannot show the intent is achieved;
   - **fits:** none of the above.
2. Only the questions that did not pass, one sentence each, with IDs.
3. The smallest change to the requirement, with the rules and checks that change with it. Ask a question only with the verdict **needs your decision**: the one question whose answer settles it.

If everything passes, give only the first line. If the mismatch comes from execution feedback, follow [maintain](intent-check.md).

**Done when** the report covers every question that did not pass and INTENT is unchanged.
