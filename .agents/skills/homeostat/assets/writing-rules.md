# Writing rules

Apply these rules to content that agents write in this project.

<!-- Template: match the paths, languages and content types to the project. Remove anything that does not apply, and remove this comment. -->

## All content

1. Write for the person or agent who will use the content.
2. Use each term as `GLOSSARY.md` defines it. Use one term for one idea.
3. Separate facts, decisions and assumptions. Give evidence for each important fact.
4. Keep each fact or rule in one source, and link to it.
5. Write down what the reader cannot find quickly in code or configuration. Link to the rest.
6. Write dates as `YYYY-MM-DD`.
7. Replace outdated content. Retain decision records as history.
8. Exclude secrets, unnecessary personal data and details of one machine from project files.
9. Name the file, command, rule or check that you mean.

## Instructions for agents

Use these rules for steps, rules and acceptance conditions. They use ideas from ASD-STE100 but do not claim full compliance. ASD-STE100 covers English. In another language, use the same ideas without its English word list or word limits.

1. Use the active voice and a direct command.
2. Put one instruction in each sentence. In English, try to use 20 words or fewer.
3. Put the condition before the action: "If the check fails, correct the work."
4. Use one word for one meaning.
5. State the required action. Use a prohibition only for a hard limit, and also give the required action.
6. Put a warning before the step that needs it. State the possible result.
7. End each procedure with a condition that the reader can check. Say which items it covers.
8. Give a reason only when it helps the reader to decide.

Where the reader must judge, give the goal, evidence and limits. Leave the method open. Use a short example when it makes a difference clear.

Give each rule these three parts:

> **When:** You change a public API.
>
> **Do:** Update its contract test in the same change.
>
> **Check:** The contract test fails if the API and the contract differ.

If no tool can check a rule, name its reviewer under **Check**. When a connected and proved check fully covers a rule, remove the rule's text. Put what is wrong, why it matters and how to fix it in the check's error message.

When no tool checks a text rule, add a registry entry for it in `harness/registry.md` with `Level: text` and `Interim for: <the check that would replace it, or none known>`.

## Always-loaded instructions

Use these rules for files that every agent session loads, such as `AGENTS.md`, and for each line that points to another file.

1. Treat each line as a cost that every session pays. Keep only the rules that an agent needs before it opens another file, and pointers to the rest.
2. Write a pointer as a key word, the material it leads to, and each case that needs it. Give one trigger for each case. Two names for one case are one trigger.
3. Write each fact and rule in one source. Link to it from other files.
4. Write what the agent cannot find by looking: a convention, the reason for a choice, a trap. Leave out what one command or file shows, such as scripts, configuration and the folder layout. A copy of it goes out of date.
5. State the behavior you want. A prohibition puts the unwanted behavior in front of the agent. Use one only for a hard limit, and give the wanted action with it.
6. Remove each sentence that does not change what an agent does by default.
7. Use one short, well-known word for an idea that repeats, such as _tracer bullet_ or _red_ and _green_, instead of a sentence each time.

## Lessons

Write each lesson as `harness/rules/capture.md` says.

## Other content

| Content            | Write                                                                                                                                                                                                                                                              |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Decision record    | The decision, then its reason, important alternatives and effects. Mark a replaced record and link to the new one.                                                                                                                                                 |
| As-build document  | A clear description of what exists now, with a structure that people can read easily.                                                                                                                                                                              |
| Artifact           | The purpose, date and result first. Then give its limits and the source of each decision or ticket.                                                                                                                                                                |
| INTENT             | The project's intent model: intents, their actors and problems, signals, assumptions, constraints and rejected directions, with sources and status. The user confirms each change of meaning.                                                                      |
| Agent instructions | Follow **Always-loaded instructions** above.                                                                                                                                                                                                                       |
| Glossary entry     | The term, one sentence on what it means and what it does not mean, and the words to avoid for the same idea.                                                                                                                                                       |
| Code               | Clear names and structure. Follow `Comment policy` in `harness/registry.md`. If it is `keep`, a comment may explain why, not what. If it is `none-in-code`, write no comments; the lint check enforces it. Tool directives with a reason and license headers stay. |

## Finish

1. Read the changed content as its user would.
2. Remove repeats, outdated text and sentences that do not change what the reader does or understands.
3. Run the required checks.
4. Review each rule that a tool cannot check.

Writing is **done** when each changed file follows the rules for its content type, and each unchecked rule is reported.
