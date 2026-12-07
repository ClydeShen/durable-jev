# Azure: durable agent service evidence

Verified: 2026-12-07

Scope: map durable-jev components (deterministic durable rule-service agents, human tasks, long waits, A2A, MCP, bounded LLM calls, SQLite state, HTTP gateway, static console) to Azure services. "Status" is what the cited page says, with the page's `updated_at` date. A page that carries no preview label is reported as "no preview label", not as a GA claim, unless the page says GA.

## Component mapping

| Component | Azure service(s) | Status (source date) | Terraform resource | Source # |
| --- | --- | --- | --- | --- |
| Durable execution, long waits, timers, external events (human-in-the-loop) | Durable Task Scheduler (DTS) as backend, plus Durable Task SDKs or Durable Functions as the programming model | DTS: no preview label on core service; storage-provider table says "Generally available (GA)" (2026-11-24). Task queues sub-feature is preview (2026-11-29). ARM API `2026-02-01` is a non-preview version | azurerm: no Terraform resource found (no `durable_task*` doc in azurerm `website/docs/r`, 1115 entries, checked 2026-12-07). azapi: `azapi_resource` with type `Microsoft.DurableTask/schedulers@2026-02-01` (SKU `Consumption` or `Dedicated`) | 1, 2, 3, 4, 17 |
| Durable Task SDK for JavaScript/TypeScript | `@microsoft/durabletask-js` + `@microsoft/durabletask-js-azuremanaged`, Node.js 22+, generator-based orchestrations, entities supported | GA per the Learn page (2026-11-29); the npm `latest` of `@microsoft/durabletask-js` is 0.4.0, a pre-1.0 version (checked 2026-12-07) | n/a (library) | 5 |
| Durable Functions (Azure Functions hosting) | Durable Functions with DTS backend; JavaScript and TypeScript listed as supported | Supported (page `ms.date` 2026-05-20, updated 2026-11-29) | azurerm: `azurerm_linux_function_app` exists (repo listing). DTS itself: see row 1 | 6, 17 |
| Workflow engine alternative | Azure Logic Apps (Standard stateful workflows) | No preview label for workflows; agent loop and MCP described as capabilities (2026-11-26). Run duration default 90 days (2026-10-29) | `azurerm_logic_app_standard`, `azurerm_logic_app_workflow` | 7, 8, 17 |
| "Durable agent" (agent hosting with durable state) | Microsoft Agent Framework durable extension on Azure Functions or self-hosted Durable Task worker; Foundry Agent Service hosted agents | See Durable agent offerings | No Terraform resource found for durable extension (it is a library). Foundry: see rows below | 9, 10, 11 |
| Agent hosting, managed | Microsoft Foundry Agent Service (prompt agents, hosted agents, Responses API) | Page lists features; GA/preview is per feature (2026-12-05). Hosted agents page carries no overall status label (2026-12-06) | azurerm: `azurerm_cognitive_account`, `azurerm_cognitive_account_project`, `azurerm_ai_foundry` and `azurerm_ai_foundry_project` (the last two are the Foundry hub-classic model per provider docs). No Terraform resource found for the agents themselves | 12, 13, 17, 18 |
| A2A (server and client) | Foundry Agent Service incoming A2A endpoint and A2A tool; API Management does not document A2A in the MCP page | A2A v1.0 GA; v0.3 preview (2026-11-30). v1.0 is JSONRPC only, text modality only, no streaming. Hosted agents: v1.0 single-turn `SendMessage` only | none (configured by REST/SDK `PATCH` on the agent; connection via ARM `connections` with category `RemoteA2A`). azurerm has `azurerm_cognitive_account_project_connection_entra_id` but nothing verified for `RemoteA2A` | 14, 13 |
| MCP tools (server) | Azure Functions MCP extension (tool, resource, prompt triggers; Streamable HTTP); API Management MCP servers | Functions: page gives no GA/preview label (2026-12-01). APIM: no preview label, tools only, no resources/prompts, not in workspaces (2026-10-20) | Functions: `azurerm_linux_function_app`. APIM: `azurerm_api_management`, `azurerm_api_management_api`; no azurerm resource found for the MCP server object (APIM page says Terraform is supported via REST/ARM, likely azapi: Unverified) | 15, 16, 17 |
| MCP tools (client from agents) | Foundry Toolbox (managed MCP-compatible endpoint), remote MCP servers in Foundry | Described without status label (2026-12-05); Copilot harness is preview | no Terraform resource found | 12 |
| LLM model access (bounded judgements, investigations) | Azure OpenAI in Microsoft Foundry Models (models sold by Azure) | Current catalog page (2026-11-24); per-model availability varies by region | `azurerm_cognitive_account` (kind `OpenAI`), `azurerm_cognitive_deployment` | 19, 17, 20 |
| State store (SQLite replacement, JSON records) | Azure Cosmos DB for NoSQL; Azure SQL Database; Azure Database for PostgreSQL flexible server | Cosmos limits page 2026-08-25. SQL and PostgreSQL status pages not fetched: Unverified | `azurerm_cosmosdb_account`, `azurerm_cosmosdb_sql_database`, `azurerm_cosmosdb_sql_container`; `azurerm_mssql_server`, `azurerm_mssql_database`; `azurerm_postgresql_flexible_server` | 21, 17 |
| HTTP gateway | Azure API Management (classic and v2 tiers) | MCP features on all tiers listed incl. Developer to Premium v2 (2026-10-20) | `azurerm_api_management`, `azurerm_api_management_api` | 15, 17 |
| Static web console | Azure Static Web Apps (Entra ID and GitHub auth, reverse-proxied API, can link APIM or Container Apps backend on standard plan) | No preview label (2026-01-23) | `azurerm_static_web_app` | 22, 17 |
| Compute for the gateway, workers, A2A transport | Azure Container Apps (DTS SDKs run on any compute incl. Container Apps) | DTS page lists Container Apps, AKS, App Service, VMs (2026-11-29) | `azurerm_container_app`, `azurerm_container_app_environment` | 1, 17 |
| Identity | Microsoft Entra ID, managed identity; DTS RBAC role `Durable Task Data Contributor`; Foundry agent identity; Foundry role `Foundry Agent Consumer` for A2A | DTS and Foundry pages state these (2026-11-29, 2026-11-30). Entra product pages not fetched: Unverified | `azurerm_user_assigned_identity`, `azurerm_role_assignment` | 1, 3, 14, 17 |
| Events and queues (task notifications, cross-service events) | Azure Service Bus; Azure Event Grid | Service Bus quotas page 2026-10-14. Event Grid product page not fetched: Unverified | `azurerm_servicebus_namespace`, `azurerm_servicebus_queue`, `azurerm_servicebus_topic`; `azurerm_eventgrid_topic`, `azurerm_eventgrid_system_topic`, `azurerm_eventgrid_event_subscription` | 23, 17 |
| Observability | Application Insights and Azure Monitor; DTS dashboard; Foundry tracing to Application Insights | Foundry and hosted-agent pages describe OpenTelemetry traces into Application Insights (2026-12-06). App Insights product page not fetched: Unverified | `azurerm_application_insights`, `azurerm_log_analytics_workspace`, `azurerm_monitor_diagnostic_setting` | 13, 1, 17 |

## Durable agent offerings

1. Microsoft Agent Framework durable extension (source: 9, 24). Makes Agent Framework agents, multi-agent orchestrations and graph workflows durable via Durable Task. Two hosting models: Azure Functions, or bring-your-own compute (self-hosted Durable Task worker). Supports human-in-the-loop waits that consume no compute, checkpointing, resumption. Languages: C# and Python only; the page and the repo README do not mention TypeScript or JavaScript. Status: the Learn page says "Keep the prerelease options shown for preview packages" and installs with `--prerelease`; it does not give an overall GA/preview label (2026-11-06). Treat as preview-like (Unverified overall status).
2. Microsoft Agent Framework core (source: 25). Languages listed: .NET, Python, Go (Go in public preview, Go 1.26+). TypeScript is not listed (2026-10-28). It describes itself as successor to Semantic Kernel and AutoGen. Agents there are LLM loops; it also offers graph and functional workflows. Overview does not state a GA label.
3. Foundry Agent Service (source: 12, 13). Prompt agents (no code), voice prompt agents, hosted agents (container or zip, Python and C# only, per-session VM sandbox, idle timeout 2 to 240 minutes, session deleted after 30 days idle, persistent `$HOME`, platform state store with 30-day default item idle window). Hosted-agent "resilient execution" preserves work across process stops. The JS/TS SDK `@azure/ai-projects` can call and configure agents (source 14) but TypeScript is not a hosted-agent language.
4. Durable Task Scheduler plus Durable Task SDK for JS/TS (source: 1, 5). This is the one verified path that keeps the codebase in TypeScript and gets managed durable execution: orchestrator as generator function, timers, external events (human tasks), entities, sub-orchestrations, retries, continue-as-new, suspend/resume.
5. Logic Apps Standard (source: 7). Visual workflows, stateful, 90-day default run duration, agent loops and MCP described. Not code-first TypeScript; would replace rule orchestration logic with designer workflows.

Mapping consequence: no Azure offering was found that is both "durable agent" and TypeScript-hosted. For TypeScript the verified combination is DTS + `@microsoft/durabletask-js`. The Agent Framework durable extension and Foundry hosted agents are C#/Python only.

## Forced design changes

1. Orchestrator determinism and replay (source 26). Orchestrators replay from event-sourced history. In JS/TS SDK: no `new Date()`/`Date.now()` (use `ctx.currentUtcDateTime`), no `crypto.randomUUID()` (use `ctx.newGuid()`), no `setTimeout` (use `ctx.createTimer`), no direct network or I/O (move to activities), no environment variable reads (pass as input or activity result), no static variables, no async work other than context APIs. Random numbers: from an activity or a fixed-seed generator. Durable Functions JS orchestrators must be synchronous generators, not `async` (same page). The Durable Task JS SDK examples use `async function*`; the page does not reconcile the two, so test against the specific package (Unverified).
2. Orchestrator code versioning (source 26). Code changes can break replay of running orchestrations; documented strategies are side-by-side deployment and version-specific task hub names. durable-jev's SQLite state machine has no replay, so existing rule evaluation code in orchestrators must be re-split into pure orchestrator logic plus activities.
3. Payload limits (source 1). DTS maximum 1 MB for each of orchestrator input/output, activity input/output, external event data, custom status, entity state; 3.9 MB per work item completion; instance ID at most 100 printable ASCII characters (IDs starting with `@` reserved for entities). Large payload offload to Blob Storage is preview and is not available for JavaScript (source 27): JS must pass references (blob URI or record id) instead of payloads. Evidence blobs, LLM transcripts and investigation outputs must be stored outside orchestration state.
4. Scheduler limits (source 1). Consumption SKU: 10 schedulers per region per subscription, 5 task hubs per scheduler; Dedicated SKU: 25 task hubs per scheduler; these cannot be raised. Task hubs on one scheduler share resources.
5. History and retention (source 1, 3). Completed instance history needs autopurge policies; the scheduler holds state in its own internal store, not a storage account you own, so the SQLite-as-source-of-truth model for audit data must move to a separate store (Cosmos/SQL/PostgreSQL) written from activities.
6. No cross-service ACID (source 1). DTS durability covers workflow state only; external business data changes need compensation or idempotent activities.
7. Connectivity and identity (source 1). Workers connect to DTS over gRPC with TLS, authenticated by Entra identity; `Durable Task Data Contributor` RBAC on the task hub; Azure connectivity required (no disconnected mode, source 2). Local development uses the DTS emulator (Docker), which keeps state in memory and is not for production.
8. Foundry A2A limits (source 14, 13). Incoming A2A on Foundry: v1.0 JSONRPC only, text only, no streaming, tasks and contexts retained 60 days from last write, Entra auth required (no anonymous agent card, no API keys); requests without a version default to preview v0.3. Hosted agents accept only single-turn blocking `SendMessage` (no `contextId`, `taskId`, `GetTask`). If durable-jev keeps its own A2A transport on Container Apps/APIM instead of Foundry endpoints, none of these limits apply but Entra auth on the gateway is still needed.
9. MCP (source 15, 16). APIM exposes tools only (no MCP resources or prompts) and not in workspaces. Functions MCP extension in Azure requires the `mcp_extension` system key unless `webhookAuthorizationLevel` is `Anonymous`; the SSE transport uses the host storage queue.
10. Logic Apps option (source 8, 7). Stateful run history retention default 90 days, run duration default 90 days; message size limits are per action; behaviour is at-least-once delivery, so idempotence is required.
11. State store (source 21, 23). Cosmos DB item max 2 MB, logical partition 20 GB, single transaction batch 100 operations on one partition key. Service Bus message max 256 KB (Standard) or up to 100 MB over AMQP (Premium). The current SQLite store schema must be mapped to these limits.
12. Agent Framework durable extension (source 9). If used, the TypeScript code cannot host it (C#/Python only); upgrading a deployed worker against old workflow histories needs replay-compatibility review (page's Important note).

## Unverified

- Overall GA/preview status of the Agent Framework durable extension and of Foundry hosted agents (pages give per-feature labels only).
- GA/preview status of the Azure Functions MCP extension and of Logic Apps agent workflows (pages give no label).
- Whether the Durable Task JS SDK and the Durable Functions JS rule "orchestrators must not be `async`" are compatible (source 26 shows `async function*` for the SDK and "synchronous generator" for Durable Functions).
- Terraform for DTS: the azurerm list was taken from GitHub `hashicorp/terraform-provider-azurerm` `website/docs/r` on branch `main` (1115 docs). registry.terraform.io pages are client-rendered and returned empty to the fetch tool, so registry-page names were not read directly. No azurerm release version was checked for DTS support. The azapi type `Microsoft.DurableTask/schedulers` comes from the Learn ARM reference; a task hub resource type was not checked.
- Terraform resource for APIM MCP server objects, Foundry agent definitions, and Foundry `RemoteA2A` connections: none verified.
- Status/limits pages for Azure SQL Database, PostgreSQL flexible server, Event Grid, Application Insights, Entra ID, and Azure OpenAI model GA were not fetched (resource names only verified in the azurerm doc listing).
- A2A on API Management: not documented on the MCP overview page; not searched elsewhere.
- Pricing and regional availability beyond the Foundry hosted-agent region list were not collected.

## Sources

All accessed 2026-12-07. Dates in parentheses are the page `updated_at` (or `ms.date` where stated).

1. https://learn.microsoft.com/en-us/azure/durable-task/scheduler/durable-task-scheduler (updated 2026-11-29)
2. https://learn.microsoft.com/en-us/azure/durable-task/common/durable-task-storage-providers (2026-11-24)
3. https://learn.microsoft.com/en-us/azure/durable-task/sdks/durable-task-overview (2026-11-29)
4. https://learn.microsoft.com/en-us/azure/templates/microsoft.durabletask/schedulers (2026-10-20)
5. https://learn.microsoft.com/en-us/azure/durable-task/sdks/durable-task-overview (JS row and Node.js 22 note; same page as 3)
6. https://learn.microsoft.com/en-us/azure/durable-task/durable-functions/durable-functions-overview (updated 2026-11-29)
7. https://learn.microsoft.com/en-us/azure/logic-apps/logic-apps-overview (2026-11-26)
8. https://learn.microsoft.com/en-us/azure/logic-apps/logic-apps-limits-and-config (2026-10-29)
9. https://learn.microsoft.com/en-us/agent-framework/hosting/durable-extension (2026-11-06)
10. https://learn.microsoft.com/en-us/agent-framework/overview/ (2026-10-28)
11. https://learn.microsoft.com/en-us/azure/foundry/agents/overview (2026-12-05)
12. https://learn.microsoft.com/en-us/azure/foundry/agents/overview (same as 11; toolbox, MCP, A2A, enterprise sections)
13. https://learn.microsoft.com/en-us/azure/foundry/agents/concepts/hosted-agents (2026-12-06)
14. https://learn.microsoft.com/en-us/azure/foundry/agents/how-to/enable-agent-to-agent-endpoint (2026-11-30)
15. https://learn.microsoft.com/en-us/azure/api-management/mcp-server-overview (2026-10-20)
16. https://learn.microsoft.com/en-us/azure/azure-functions/functions-bindings-mcp (2026-12-01)
17. https://github.com/hashicorp/terraform-provider-azurerm/tree/main/website/docs/r (resource doc listing, read through the GitHub API; corroborated by ctx7 library `/hashicorp/terraform-provider-azurerm` docs for `azurerm_cognitive_deployment`, `azurerm_ai_foundry`, `azurerm_ai_foundry_project`)
18. https://github.com/hashicorp/terraform-provider-azurerm/blob/main/website/docs/r/ai_foundry_project.html.markdown (describes the hub-classic model)
19. https://learn.microsoft.com/en-us/azure/foundry/foundry-models/concepts/models-sold-directly-by-azure (2026-11-24)
20. https://github.com/hashicorp/terraform-provider-azurerm/blob/main/website/docs/r/cognitive_deployment.html.markdown
21. https://learn.microsoft.com/en-us/azure/cosmos-db/concepts-limits (2026-08-25)
22. https://learn.microsoft.com/en-us/azure/static-web-apps/overview (2026-01-23)
23. https://learn.microsoft.com/en-us/azure/service-bus-messaging/service-bus-quotas (2026-10-14)
24. https://github.com/microsoft/agent-framework-durable-extension (README read via fetch; no status line, .NET and Python only)
25. https://learn.microsoft.com/en-us/agent-framework/overview/ (same page as 10)
26. https://learn.microsoft.com/en-us/azure/durable-task/common/durable-task-code-constraints (2026-10-13)
27. https://learn.microsoft.com/en-us/azure/durable-task/scheduler/durable-task-scheduler-large-payloads (2026-11-29)
