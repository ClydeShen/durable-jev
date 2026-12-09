---
name: intent-modeling
description: Calibrate a requirement or epic against real outcomes and a project's INTENT, present inferred intent and conflicts smoothly, and maintain INTENT when execution feedback loops back. Use before acting on a requirement, epic, story or ticket; to check, create, use or update a project's INTENT; or to say a user's intent back in your own words.
compatibility: Works from the conversation. Work with a project INTENT needs file access and Node.js for its check script.
metadata:
  internal: true
---

# Intent Modeling

**INTENT** is the project's intent model ([format](references/intent-format.md)): actors, their problems, the intents that address them and how intents contribute to each other, with achievement signals, assumptions, constraints, exclusions, trade-offs, obstacles and the source of each entry. It holds the user's decisions. You do the reasoning. Each rule names its **origin**, the part of the system or outside party it natively belongs to, or the rules it is **derived from**.

Use the project's language rule for saved files.

## Select the path

| Need                                                                                                       | Path                                                       |
| ---------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| Verify a requirement, epic, feature, story, plan or ticket: its description, acceptance examples and scope | Read [verify](references/judge.md) and follow it.          |
| Say the user's intent back, or build or extend INTENT                                                      | Read [model](references/update.md) and follow it.          |
| Execution feedback or evidence contradicts INTENT, or INTENT may be outdated                               | Read [maintain](references/intent-check.md) and follow it. |

Do each path that applies, without repeating a completed step. If the task is clear and routine, do the task without this process.

## Rules for every path

- **Provenance:** in conversation, mark each part of an intent **stated** (the user said it), **verified** (code or project documents show it), **inferred** (your reading) or **unknown** (missing). Code shows current behavior, not what the user wants.
- **Read INTENT through its script:** `scripts/intent-check.mjs` in this skill's folder. `node <script> query <INTENT file> <IDs or keywords>` prints the related part of the model; `node <script> check <INTENT file>` prints errors and warnings; `node <script> trace <INTENT file> <ref>` prints a rule's root and every rule and check derived from it. An error means that part of the model is broken. A warning, such as a stale entry, is a prompt to confirm the entry before you rely on it.
- **Confirmation:** INTENT changes only after the user confirms the exact edit you show. When they state a meaning, they confirm the meaning, not your wording of it: show the edit and wait. Before they confirm agent wording or vague wording, show one concrete case it allows and one it rejects. A quick "sure" to vague prose is not confirmation.
- **Questioning:** each question interrupts the user. Find facts yourself, and ask only for a decision the current work cannot go on without, with your recommended answer; usually that is one question. Everything else goes into your report as a recommendation. After two rounds without progress, stop and propose the next concrete move.
- **Presentation:** lead with the plain-language verdict and give entry IDs inline as evidence. Show JSON only when asked or when confirming an exact edit. When the user or a calling tool sets an output format, use it.

## Finish

Report each open uncertainty that could change the work. If INTENT changed, read the change back, and report what you did not check.

**Done when** each selected path meets its **Done when** condition.
