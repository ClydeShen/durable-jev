# herdr: AI-native design evidence

Verified: 2026-12-07

## Subject

herdr is a terminal runtime ("the runtime your coding agents live on") for coding agents: a single Rust binary with a background server, persistent sessions, per-pane agent status (working / blocked / idle), a CLI and socket API that agents use to drive it, and plugins. Apache-2.0. It is not a rule engine or a typed-domain framework, so only its agent-facing documentation practices transfer.

- Repo: https://github.com/herdrdev/herdr (the URL https://github.com/ogulcancelik/herdr, used by third-party indexes, is the same project; the README and AGENTS.md name `herdrdev/herdr` as canonical). Accessed 2026-12-07.
- Examined: `master` at commit `fc0f99a5c54e40e60270c4f91c20ebaef03bb924` (2026-12-05), Cargo version 0.9.5. Shallow clone; no git tags were present in the clone, and the GitHub page showed no release number. Accessed 2026-12-07.
- Identification confidence: high. Not to be confused with `herd-os/herd` (a Go orchestration project).
- Limitation: the website (herdr.dev) was not fetched. The same docs live in the repo under `docs/next/website/src/content/docs/` and were read there.

## Principles

| Principle | herdr mechanism | Status | Source |
|---|---|---|---|
| 1. The typed contract is the manual | The socket protocol types in `src/api/schema.rs` derive `schemars::JsonSchema`. The full JSON Schema (requests, responses, errors, events) is a shipped artifact, `docs/next/api/herdr-api.schema.json`, and the binary prints it with `herdr api schema [--json]`. Prose docs (`socket-api.mdx`) sit on top of it. | Supported for the wire protocol. Not true of the CLI prose or SKILL.md, which are hand-written. | [2][3][4] |
| 2. Manual generated from the real registry, cannot go stale | The API schema is generated from the Rust types. The config reference is a JSON file checked against the serde structs by `scripts/config_reference_check.py`. `skills/herdr/SKILL.md` is embedded in the binary via `include_str!` and printed by `herdr --skill`, so the skill text always matches the installed version. | Partially supported. Schema: generated. Config reference: hand-kept but mechanically checked. Skill and prose docs: hand-written, version-matched by embedding, not generated. | [3][5][6][7] |
| 3. Layered entry: short, then concept, then detail | README (about 5 KB) leads to docs. Docs order: quick-start, concepts, agents, cli-reference, socket-api, then the schema. The agent skill is about 15 KB. The SKILL says: "The installed binary is the authority for command syntax. Start with `herdr --help`", then run each command group bare to print its help. | Supported | [1][5][8] |
| 4. Fast, exact validation feedback | CLI docs: "Invalid arguments are rejected before connecting to the server", and one argument definition drives parsing, `--help` and completion. API errors carry a string `code` and `message` (`ErrorBody`). Examples: `pane_not_found`, `invalid_resume_argv`, `resume_not_accepted`. Messages seen in source, such as `unknown agent status \`{value}\``, `invalid {name}: {value}`, `unknown option: {value}`, name the offending value. | Partially supported. Stable machine codes and value-echoing errors exist. Messages listing the valid values were not found in the sampled source. | [3][8][9] |
| 5. The running system describes itself | `herdr api schema`, `herdr --skill`, `herdr --help` and each bare command group. `agent.explain` / `herdr agent explain <pane> --json` returns final state, matched rule, evaluated rule evidence and manifest source and version. The server advertises its supported API methods and capabilities to clients. The SKILL tells agents: "Most control commands return JSON. Read identifiers and state from those responses instead of predicting them." | Supported | [5][8][10] |
| 6. Drift tests | `generated_protocol_schema_artifact_is_current` in `src/api/schema/tests.rs` fails when the committed schema differs from the generated one, with the fix command in the message (`HERDR_UPDATE_API_SCHEMA=1 just test-one ...`). `config_reference_check.py` reports "exact missing, stale, duplicated, or value-drifted entries". `agent_detection_manifest_check.py`, `docs_translation_parity.py`, `just release-docs-check` and `scripts/docs/*.test.ts` also check docs and distribution consistency. Frozen wire fixtures (`tests/fixtures/endpoint-method-shapes-v1.json`) must never be updated "merely to bless a wire change". | Supported | [3][6][7][11] |
| 7. Real examples | `AGENTS.md` requires capturing real agent screens from a live pane (`herdr agent read <pane> --source detection`) before editing detection manifests. The project skill `herdr-throwaway-repro` drives a disposable real session. The same file bans tests that classify captured or invented CLI screens against bundled agent rules. The docs show concrete JSON request and response examples (`agent.explain`, creation responses). | Partially supported. Real examples feed development and docs. herdr deliberately does not keep real-example fixtures as regression tests for detection rules. | [2][8][12] |
| 8. Size budget for guide documents | No numeric budget, linter or size check found for SKILL.md, AGENTS.md or docs. Only issue and bug reports are capped ("roughly one screen"). AGENTS.md is itself about 31 KB, so it is not kept small. | Not found | [2][13] |

## Other practices

- Scoped, layered AGENTS.md: universal rules, maintainer-only, local-machine-only and external-contributor sections, each stating who it applies to and how to verify that (`.github/MAINTAINERS`, fail closed to the stricter rule). [2]
- The skill has a precondition gate (`test "${HERDR_ENV:-}" = 1`; if it fails, stop) and a narrow trigger: "Use only when the user explicitly mentions Herdr". [5]
- Identity is explicit and stable: opaque IDs (`w1:p1`), closed IDs never reused, and caller context injected into each pane as env vars (`HERDR_PANE_ID` etc.). [5]
- Warnings about unsafe discovery: "Do not run bare `herdr` for discovery"; "Do not probe a mutating nested command by omitting arguments". [5]
- Compatibility contracts for machine consumers: immutable named codecs, optional fields with defaults, `Unknown` enum fallbacks, advertised capabilities, so a missing feature "disables only that action". [2]
- Docs lifecycle: `docs/next` (draft), `docs/preview` (CI-owned snapshot), `docs/versions/<x.y.z>` (published, version-matched); the release gate refuses missing translations. [2][7]
- Detection rules are data (`src/detect/manifests/*.toml`) with a hot-reload loop and an `explain` command that shows which rule matched. [2][10]
- Agent contribution guardrails: no unsolicited implementation PRs; issues only for reproduced bugs; no AI co-author lines in commits. [2][13]
- Tests target the engine with synthetic input, not particular third-party agents. The statement that engine tests do not prove compatibility with the live CLI separates scripted from runtime evidence. [2]
- Project-local agent skills for maintainers (`.agents/skills/`: pre-release audit, throwaway repro, triage). [1]

## Not adopted (shapes)

We take principles only. We will not copy:

- The CLI surface (`herdr <group> <command>`, `--help` group discovery, JSON-over-socket API, `herdr api schema`). Our equivalent is a registry-derived guide from the rule core.
- File and layout names: `skills/herdr/SKILL.md`, `docs/next|preview|versions`, `.agents/skills`, `.github/MAINTAINERS`, the `*.mdx` website tree, translations.
- Rust and `schemars` as the schema source. We derive from our own TypeScript types and registry.
- The sandbox and environment gate (`HERDR_ENV=1`, injected pane env vars, throwaway sessions, worktree layout under `../herdr-worktrees`).
- Release and channel machinery (preview and stable channels, protocol versioning, frozen wire codecs).
- Contribution gating (approved-contributor lists, bot reviews, maintainer-only merge).

## Sources

1. https://github.com/herdrdev/herdr (repo root, tree listing, README); also reached as https://github.com/ogulcancelik/herdr. Accessed 2026-12-07.
2. `AGENTS.md` at commit fc0f99a5c54e40e60270c4f91c20ebaef03bb924, https://github.com/herdrdev/herdr/blob/fc0f99a5c54e40e60270c4f91c20ebaef03bb924/AGENTS.md. Accessed 2026-12-07.
3. `src/api/schema/tests.rs` (`generated_protocol_schema_artifact_is_current`) and `src/api/schema.rs` (schemars derive), same commit. Accessed 2026-12-07.
4. `docs/next/api/herdr-api.schema.json`, same commit. Accessed 2026-12-07.
5. `skills/herdr/SKILL.md`, same commit. Accessed 2026-12-07.
6. `scripts/config_reference_check.py`, same commit. Accessed 2026-12-07.
7. `justfile` (`release-docs-check`, `docs-contract-test`, `maintenance-test`), same commit. Accessed 2026-12-07.
8. `docs/next/website/src/content/docs/cli-reference.mdx`, `socket-api.mdx`, `agent-skill.mdx`, same commit. Accessed 2026-12-07.
9. `src/api/server.rs`, `src/cli/agent/bindings.rs`, `src/cli/pane.rs`, `src/app/agent_view.rs` (error codes and messages), same commit. Accessed 2026-12-07.
10. `socket-api.mdx` section on `agent.explain` and capability advertisement, same commit. Accessed 2026-12-07.
11. `scripts/test_*.py`, `scripts/docs/*.test.ts`, `tests/fixtures/endpoint-method-shapes-v1.json` (named in AGENTS.md), same commit. Accessed 2026-12-07.
12. `.agents/skills/herdr-throwaway-repro` (directory listing only; SKILL body not read), same commit. Accessed 2026-12-07.
13. `CONTRIBUTING.md` and `src/main.rs` (`include_str!` of SKILL.md, `--skill` flag), same commit. Accessed 2026-12-07.

Unverified: herdr.dev website pages (not fetched); contents of `.agents/skills/*`; absence of size budgets beyond a grep of AGENTS.md, CONTRIBUTING.md, skills and scripts; whether validation errors elsewhere in `src/` list valid values (only a sample was read).
