# An agent is a durable rule service, not an LLM loop

The industry's "durable agent" (Microsoft Agent Framework's durable extension, Temporal with the
OpenAI Agents SDK, AWS AgentCore) makes an LLM-driven loop durable. In this project an **agent** is
the deterministic rule service of a domain: it evaluates rules, owns human tasks, survives restarts
and is what an agent card describes. LLM loops (investigations) and single LLM judgements support
an agent but are never called agents. We chose this so that authority over approvals, plans and
release stays with deterministic rules and people, and so the name matches what other agents see
over A2A. The cost is that our use of "durable agent" differs from the industry's: when citing the
industry trend, state that this project places durable execution on the rule service.
