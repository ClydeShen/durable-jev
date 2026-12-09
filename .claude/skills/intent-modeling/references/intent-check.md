# Maintain INTENT

Use this path when execution feedback or other evidence contradicts INTENT, when a requirement relies on an entry that `check` flags, or when the user asks whether INTENT is current.

## 1. Triage each mismatch

Put each mismatch into one case before any change:

| Case                                                                              | Action                                                                                   |
| --------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| **Implementation bug:** the code differs from INTENT                              | Report it with the fix you recommend. INTENT stays unchanged.                            |
| **The world differs from the plan:** an obstacle appeared or an assumption failed | Fix the plan. Propose the new obstacle, or the assumption's new state with its evidence. |
| **Model defect:** unclear wording, a wrong link or a missing entry                | Propose the fix.                                                                         |
| **Intent shift:** the user wants something different now                          | Propose the change under a new ID, and retire the old one.                               |

Judge a workaround or exception against the original intent it serves, not against the last compromise.

**Done when** each mismatch has a case and evidence.

## 2. Review flagged entries

For each entry the work relies on and `check` flags, play it back and ask the user what it means now. When a rule derives from a retired or missing rule, `trace` it and propose the link to the rule that replaced it. A confirmation without change sets `reviewed`. A change goes to step 4.

**Done when** each flagged entry the work relies on is confirmed, changed or an open question.

## 3. Keep INTENT small

Propose to the user:

- merging overlapping entries: keep one and retire the other with `replacedBy`;
- retiring abandoned entries without a successor, and split entries with `consider`;
- setting an achieved intent's `state` to `achieved`. It stays in INTENT and guards against regression.

**Done when** each `check` warning about unreferenced entries or the size budget has a proposal or a reason to keep the entry.

## 4. Apply

Follow steps 4 and 5 of [model](update.md) for each proposed change.

If the same question stays open after two reviews, stop patching. Find the cause: no one can decide, the direction changed, the model holds too much detail, or nobody uses it. Ask the user to choose between a smaller INTENT and no INTENT. Until they choose, keep the file unchanged.

**Done when** each confirmed change is saved and checked, and each other proposal is reported as open.
