# Rule core

The industry-agnostic rule core that evaluates business cases, with each industry supplied as a
domain. Domain-specific words live in each domain's glossary; see [GLOSSARY-MAP.md](GLOSSARY-MAP.md).

## Language

**Rule core**:
The industry-agnostic part of the system: rule evaluation, the case runtime, human gates, storage,
transport, judges and investigations. It knows no domain.
_Avoid_: engine, framework, shared execution path (as the name)

**Domain contract**:
The types and validation the rule core offers every domain; whatever a domain supplies must
satisfy it.
_Avoid_: SPI, plugin API, extension API

**Domain**:
One industry's complete contribution to the system: its policy, rules, business facts, evaluators,
tools, roles and agents. A domain is self-contained: it depends only on the rule core, never on
another domain, and other domains reach it only through its agents. Logistics is the first
domain; motor insurance is the second.
_Avoid_: mod, plugin, domain pack, material pack, policy pack, business module, domain adapter

**Policy**:
The business text a domain's rules come from, written in the domain's own words.
_Avoid_: spec, requirements (for this text)

**Rule pack**:
A versioned set of a domain's rules and their parameters, derived from its policy.
_Avoid_: policy pack, ruleset (as the general name)

**Materials**:
A domain's protected source material: its policy, rule packs, cases and reference data. Only the
owner changes them.
_Avoid_: material pack, fixtures, test data

**Agent**:
A durable rule service that belongs to one domain: it owns part of that domain's rules and the
human tasks they raise, survives restarts and long waits, and is visible to other agents through
its agent card. An LLM-driven loop is never called an agent.
_Avoid_: Durable Jev Agent (historical label only), domain agent, rule service, business module

**Console UI**:
The domain-agnostic back-end view over the agents' published interface. It makes the running
system transparent: cases, rules, agents, human tasks, judgements, events and replays, plus demo
controls such as stopping a service. It performs no business operation, and renders each domain's
content only from what that domain declares.
_Avoid_: UI, web app, dashboard (as the name)

**Domain UI**:
A domain's own business front end, simulating what that domain's users see: a person signs in as
one of the domain's roles, sees the human tasks assigned to them and acts on them through the
agents' published interface. It never evaluates a rule.
_Avoid_: operator UI, role switcher, front office

**Role**:
A kind of person a domain declares, such as a dispatcher. A person acts in one role in a domain
UI; the services check every decision against the role it needs.
_Avoid_: user type, persona

**Fault injection**:
A console UI capability that stops or restarts an agent's service to show recovery. It belongs to
no role and is not a business operation.
_Avoid_: crash button, technical evaluator, service control role

**Investigation**:
A durable, multi-step LLM loop inside an agent that chooses its own tools to find
evidence or an alternative when rules cannot reach a result, and ends with a proposal a person
confirms. It never changes a case. The LLM actor in it is the investigator.
_Avoid_: investigation agent, investigation helper, helper, assistant

**Facts**:
A case's typed business data that rules read.
_Avoid_: fact shapes, payload, case data (as the name)

**Tool**:
Domain code an investigation calls to read evidence or to record a draft for a person to confirm.
A tool never changes a case and never makes a decision.
_Avoid_: action, function (as the general name)

**Evaluation kind**:
How a rule gets its result: expression, code, lookup table, judgement, human gate or combinator.
Each rule has exactly one.
_Avoid_: judgement kind (for the general idea), evaluator type

**Lookup table**:
An evaluation kind that reads a rule's result from a fixed table, such as the mixing matrix.
_Avoid_: decision table, matrix (as the general name)

**Evaluator**:
Domain code that computes one rule's result deterministically; it is what a rule of the code
evaluation kind runs.
_Avoid_: special evaluator, domain-specific logic, evaluator (for a rule's evaluation kind)

**Human gate**:
An evaluation kind whose rule waits for a person's decision or operation before it has a result.
_Avoid_: approval (as the general name), manual step

**Human task**:
The work a human gate gives to one role; a person's decision or operation completes it, and the
rule then takes its result.
_Avoid_: todo, review task, approval request

**Judge**:
A source of judgements for rule questions; the scripted judge, Jev and the LLM are judges.
_Avoid_: decision provider, semantic judge (as the general name), model provider

**Judgement**:
The answer a judge gives to one rule question, which the rule turns into a status. A judgement is
never a decision.
_Avoid_: decision, verdict

**Decision**:
A choice only a person makes: approving or rejecting a human task, or confirming completion.
_Avoid_: judgement, approval result (as the general name)

**Case**:
One business matter that a domain's agents evaluate and a person's decision completes, such as a
logistics order or an insurance claim. A case can change over several revisions; its parts, such
as cargo items or legs, are never cases of their own. Each domain names its cases in its own
glossary.
_Avoid_: order, claim (as the general name), ticket, job, workflow instance

**Completion**:
The final step of a case: once the agents' rules allow it, a person's decision ends the case.
Each domain has its own word for it, defined in that domain's glossary.
_Avoid_: release, dispatch, settlement (as the general name)

**LLM judgement**:
A single, bounded answer from an LLM to one open-ended rule question, given evidence already
collected; it yields a rule status with a rationale and never takes further steps.
_Avoid_: LLM agent, open-question agent, LLM judge (as a noun for the judgement)
