# AWS: durable agent service evidence

Verified: 2026-12-07

All sources accessed 2026-12-07. Terraform means the `hashicorp/aws` provider. "Unverified" means not confirmed from a primary page in this session.

## Component mapping

| Component | AWS service(s) | Status | Terraform resource | Source # |
| --- | --- | --- | --- | --- |
| Durable execution, long waits, human callbacks (code-first) | Lambda durable functions (checkpoint/replay SDK, waits, callbacks) | GA. Launched 2025-12-02 in us-east-2 (Python 3.13/3.14, Node.js 22/24); expanded to 14 more Regions (2025-12), 16 more (2026-04), GovCloud (2026-10), European Sovereign Cloud (2026-09). Runs up to 1 year. | `aws_lambda_function` with `durable_config { execution_timeout }` (1 to 31622400 s) | 1, 2, 3, 4, 14 |
| Durable execution, long waits, human callbacks (graph-first) | Step Functions Standard, `.waitForTaskToken`, `SendTaskSuccess/Failure/Heartbeat` | GA (mature). Standard max 1 year. Date of GA not captured. | `aws_sfn_state_machine` | 5, 6 |
| Agent hosting (durable agent offering) | Amazon Bedrock AgentCore Runtime | GA since 2025-10-13 (announcement); 8-hour execution windows and session isolation | `aws_bedrockagentcore_agent_runtime`, `aws_bedrockagentcore_agent_runtime_endpoint` | 7, 8, 9 |
| Managed agent loop | AgentCore Harness | Listed in current docs; GA/preview date Unverified | `aws_bedrockagentcore_harness` | 7, 9 |
| Agent memory | AgentCore Memory | GA since 2025-10-13 | `aws_bedrockagentcore_memory`, `aws_bedrockagentcore_memory_strategy` | 8, 10 |
| Tool gateway, MCP | AgentCore Gateway | GA since 2025-10-13 | `aws_bedrockagentcore_gateway`, `aws_bedrockagentcore_gateway_target` | 8, 10, 11 |
| Agent and user identity | AgentCore Identity; Amazon Cognito | Identity GA since 2025-10-13; Cognito GA | AgentCore Identity: `aws_bedrockagentcore_workload_identity`, `aws_bedrockagentcore_oauth2_credential_provider`, `aws_bedrockagentcore_api_key_credential_provider`. Cognito: `aws_cognito_user_pool` | 8, 12 |
| Observability | AgentCore Observability (CloudWatch, OTEL) | GA since 2025-10-13 | no Terraform resource found (CloudWatch resources are separate) | 8 |
| Policy (deterministic tool-call rules) | AgentCore Policy (Cedar-compatible) | GA 2026-03 (blog gives 2026-03-03), 13 Regions | `aws_bedrockagentcore_policy`, `aws_bedrockagentcore_policy_engine` | 13 |
| Evaluations | AgentCore Evaluations | GA 2026-03 (blog gives 2026-03-31), 9 Regions | `aws_bedrockagentcore_evaluator`, `aws_bedrockagentcore_online_evaluation_config` | 13 |
| Registry | AgentCore Registry | Listed in docs; status date Unverified | `aws_bedrockagentcore_registry` | 7, 10 |
| A2A | AgentCore Runtime hosts A2A servers (port 9000, JSON-RPC 2.0, Agent Card at `/.well-known/agent-card.json`, SigV4 or OAuth 2.0). Gateway forwards A2A via HTTP passthrough targets (no translation). | Runtime A2A: GA announcement 2025-10-13. Gateway A2A passthrough: documented, date Unverified. | Runtime resource above; gateway target covers target types (A2A target type Unverified) | 8, 11, 15 |
| MCP | Runtime hosts MCP servers (port 8000; MCP 2026-07-28 supported). Gateway aggregates MCP targets and converts Lambda/OpenAPI to MCP tools; MCP Tasks extension for long-running calls. | GA (Gateway 2025-10-13; later additions per release notes) | `aws_bedrockagentcore_gateway`, `aws_bedrockagentcore_gateway_target` | 8, 11, 16 |
| LLM model access | Amazon Bedrock (also callable from Step Functions optimized integration) | GA. Model catalogue and per-model availability not checked. | Unverified (inference has no resource; `aws_bedrock_guardrail` etc. not checked) | 6 |
| State store | DynamoDB, Aurora, RDS | GA. Not fetched this session. | `aws_dynamodb_table` | none |
| HTTP gateway | API Gateway (HTTP/WebSocket APIs v2) | GA | `aws_apigatewayv2_api` | 17 |
| Static console hosting | S3 plus CloudFront | GA. Not fetched this session. | `aws_s3_bucket`, `aws_cloudfront_distribution` | none |
| Events | EventBridge | GA | `aws_cloudwatch_event_rule` | 17 |
| Queues | SQS (Step Functions optimized integration supports `.waitForTaskToken`) | GA | `aws_sqs_queue` | 6 |

## Durable agent offerings

- AgentCore Runtime is a serverless host for agents and tools with session isolation and extended runtime for asynchronous agents. It is a host, not a durable-execution engine: long waits and replay semantics are not documented there. Execution window of 8 hours comes from the GA announcement (8). Current Runtime quota page was not fetched (Unverified).
- AgentCore does not replace Step Functions or Lambda durable functions for human-in-the-loop waits of days. Step Functions has no optimized `.sync`/`.waitForTaskToken` pattern for AgentCore (supports Request Response only) (6).
- Lambda durable functions are the closest match to "a durable rule service in code": steps, waits that suspend without compute charge, callbacks, up to one year (1, 3).
- AgentCore Policy (Cedar-compatible, deterministic) intercepts Gateway tool calls (7, 13). It could mirror the repo's trusted-scope and tool-refusal rules, but only for calls routed through Gateway.
- AgentCore Harness is a managed LLM agent loop; durable-jev agents are deterministic rule services, so Harness is a fit only for the bounded investigation role.
- AgentCore GA regions (nine, per 8): us-east-1, us-east-2, us-west-2, ap-south-1, ap-southeast-1, ap-southeast-2, ap-northeast-1, eu-central-1, eu-west-1. Gateway data plane lists more Regions (14).

## Forced design changes

Lambda durable functions (quotas page, 3):
- Replay model: code re-runs from the start and skips completed checkpoints; business logic must be deterministic and side effects wrapped in steps. This replaces the SQLite state machine rows with a checkpoint log owned by Lambda.
- Max 30,000 durable operations per execution; 100 MB total persisted data per execution; 1 MB payload per durable operation (checkpoint and callback). None can be increased.
- Max 1,000 pause/resume requests per execution.
- Function invocation timeout is still 30 minutes; the execution lives up to 1 year (`execution_timeout` max 366 days in the provider). Sync invocation payload 6 MB, async 1 MB.
- Callback send APIs: 3,000 req/s default (6,000 in us-east-1, us-west-2, eu-west-1) (4).
- Availability: `durable_config` may only be available in limited Regions per the provider docs.

Step Functions Standard (5):
- Max execution 1 year; max 25,000 history events per execution (long-lived agents must restart executions to avoid the limit).
- 256 KiB per task/state/execution input or output (hard); 1 MB per API request. Large case data must move to S3/DynamoDB with references.
- Task tokens: callbacks must be sent from principals in the same account (6). A timeout generates a new token. Use `HeartbeatSeconds` to avoid stuck waits.
- Express workflows max 5 minutes and no callback patterns (5, 6): not suitable for waits.
- Execution history retained 90 days after close (5). The SQLite audit log must be kept elsewhere if longer retention is required.
- State machine definition limit 1 MB.

Other:
- A2A: AgentCore Runtime fixes the A2A server port (9000) and path, and authenticates with SigV4 or OAuth 2.0 (15). The current A2A transport needs an adapter for these and for Agent Card serving at `/.well-known/agent-card.json`.
- MCP: Runtime MCP servers listen on port 8000; Gateway cannot put Runtime targets behind an MCP-protocol-type gateway (16). Tool calls via Gateway can be governed by Policy.
- Local SQLite store becomes network storage (DynamoDB or Aurora): single-writer, transactional assumptions need review. Item size and transaction limits not verified here.
- Identity: gateway auth moves from local to Cognito/IAM/OAuth. AgentCore Identity federates existing IdPs including Cognito (7).
- Observability: logs and traces move to CloudWatch/OTEL (8).
- Terraform: `terraform validate` examples are possible for the resources listed, but argument lists were only partially read (see Unverified).

## Unverified

- Terraform resource names were checked against the file list in `website/docs/r` of `hashicorp/terraform-provider-aws` on `main` (accessed 2026-12-07); their arguments were not read. No resource for AgentCore Observability was found there.
- AgentCore Runtime current quotas (session length, payload, idle timeout); only the 8-hour GA figure was captured. Quotas page: docs.aws.amazon.com/bedrock-agentcore/latest/devguide/bedrock-agentcore-limits.html not fetched.
- GA dates for AgentCore Harness and Registry; gateway A2A passthrough date; A2A target type in Terraform.
- Bedrock model catalogue, Region availability, quotas; DynamoDB/Aurora/RDS/API Gateway/S3/CloudFront/Cognito/EventBridge/SQS status and quotas (generally known GA, not checked).
- Lambda durable functions: complete current Region list (only partial lists seen); the `durable_config` argument list beyond `execution_timeout` (from Context7-summarised registry docs, not the live page).
- Step Functions GA date and Step Functions Terraform arguments.
- Exact meaning of the "AgentCore Runtime targets GA July 2026" and "MCP 2026-07-28" statements came from search summaries; confirm on the pages cited.

## Sources

1. https://aws.amazon.com/about-aws/whats-new/2025/12/lambda-durable-multi-step-applications-ai-workflows/ (accessed 2026-12-07)
2. https://aws.amazon.com/about-aws/whats-new/2026/04/lambda-durable-functions-16-new-regions/ and https://aws.amazon.com/about-aws/whats-new/2025/12/lambda-durable-functions-14-additional-regions/ and https://aws.amazon.com/about-aws/whats-new/2026/10/durablefunctions-govcloud/ (accessed 2026-12-07; seen as search results only)
3. https://docs.aws.amazon.com/lambda/latest/dg/gettingstarted-limits.html (Lambda quotas, durable functions section) and https://docs.aws.amazon.com/lambda/latest/dg/durable-functions.html (accessed 2026-12-07)
4. https://aws.amazon.com/about-aws/whats-new/2026/11/lambda-durable-functions-default-quotas/ (posted 2026-11-05; accessed 2026-12-07). Note: the quota table on source 3 shows higher values than this post.
5. https://docs.aws.amazon.com/step-functions/latest/dg/service-quotas.html (accessed 2026-12-07)
6. https://docs.aws.amazon.com/step-functions/latest/dg/connect-to-resource.html (accessed 2026-12-07)
7. https://docs.aws.amazon.com/bedrock-agentcore/latest/devguide/what-is-bedrock-agentcore.html (accessed 2026-12-07)
8. https://aws.amazon.com/about-aws/whats-new/2025/10/amazon-bedrock-agentcore-available/ (2025-10-13; accessed 2026-12-07)
9. https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/bedrockagentcore_agent_runtime (also .../bedrockagentcore_harness, .../bedrockagentcore_agent_runtime_endpoint) (accessed 2026-12-07; via search results)
10. https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/bedrockagentcore_memory_strategy (also .../bedrockagentcore_gateway, .../bedrockagentcore_gateway_target, .../bedrockagentcore_registry) (accessed 2026-12-07; via search results)
11. https://docs.aws.amazon.com/bedrock-agentcore/latest/devguide/gateway.html and .../gateway-target-http-runtime.html and .../gateway-target-http-passthrough.html (accessed 2026-12-07; via search results)
12. https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/cognito_user_pool (accessed 2026-12-07; via search results)
13. https://aws.amazon.com/about-aws/whats-new/2026/03/policy-amazon-bedrock-agentcore-generally-available/ and https://aws.amazon.com/about-aws/whats-new/2026/03/agentcore-evaluations-generally-available/ (accessed 2026-12-07; via search results)
14. https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/lambda_function (durable_config block; accessed 2026-12-07 via Context7 `/websites/registry_terraform_io_providers_hashicorp_aws`)
15. https://docs.aws.amazon.com/bedrock-agentcore/latest/devguide/runtime-service-contract.html and https://aws.amazon.com/blogs/machine-learning/introducing-agent-to-agent-protocol-support-in-amazon-bedrock-agentcore-runtime/ (accessed 2026-12-07; via search results)
16. https://docs.aws.amazon.com/bedrock-agentcore/latest/devguide/release-notes.html (accessed 2026-12-07; via search results)
17. https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/apigatewayv2_api and .../cloudwatch_event_rule (accessed 2026-12-07; via search results)
18. https://docs.aws.amazon.com/general/latest/gr/bedrock_agentcore.html (AgentCore endpoints; accessed 2026-12-07)
