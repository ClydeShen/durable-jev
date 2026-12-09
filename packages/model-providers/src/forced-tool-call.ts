import {
  createModels,
  type Models,
  type Tool,
  type ToolCall,
  validateToolArguments,
} from '@earendil-works/pi-ai'
import { nvidiaProvider } from '@earendil-works/pi-ai/providers/nvidia'
import { judgeInputHash } from './input-hash.js'
import {
  type JudgeAnswer,
  JudgeError,
  type Judgement,
  type JudgeQuestion,
  type JudgeState,
} from './judge.js'

const pinnedNvidiaModel = {
  provider: 'nvidia',
  id: 'nvidia/nemotron-3.5-lightning-30b-a3b',
} as const

export interface ModelJudgeOptions {
  subject: string
  models?: Models
  provider?: string
  model?: string
  apiKey?: string
  timeoutMs?: number
  maxTokens?: number
}

function nvidiaModels(): Models {
  const models = createModels()
  models.setProvider(nvidiaProvider())
  return models
}

export interface ModelTarget {
  models: Models
  providerId: string
  modelId: string
  options: ModelJudgeOptions
}

export function resolveModelTarget(options: ModelJudgeOptions): ModelTarget {
  return {
    models: options.models ?? nvidiaModels(),
    providerId: options.provider ?? pinnedNvidiaModel.provider,
    modelId: options.model ?? pinnedNvidiaModel.id,
    options,
  }
}

export interface ForcedToolCallRequest {
  target: ModelTarget
  judge: JudgeAnswer['provider']
  question: JudgeQuestion
  state: JudgeState
  systemPrompt: string
  userPrompt: string
  tool: Tool
  toJudgement: (args: Record<string, unknown>) => Judgement
}

function validatedArguments(
  request: ForcedToolCallRequest,
  call: ToolCall,
): Record<string, unknown> {
  try {
    return validateToolArguments(request.tool, call)
  } catch (error) {
    throw new JudgeError(request.judge, request.question.questionId, String(error), {
      cause: error,
    })
  }
}

export async function askForcedToolCall(request: ForcedToolCallRequest): Promise<JudgeAnswer> {
  const { judge, question, tool } = request
  const { models, providerId, modelId, options } = request.target
  const model = models.getModel(providerId, modelId)
  if (!model) {
    throw new JudgeError(judge, question.questionId, `unknown model ${modelId}`)
  }
  const startedAt = performance.now()
  const message = await models.complete(
    model,
    {
      systemPrompt: request.systemPrompt,
      messages: [{ role: 'user', content: request.userPrompt, timestamp: Date.now() }],
      tools: [tool],
    },
    {
      apiKey: options.apiKey,
      timeoutMs: options.timeoutMs ?? 30_000,
      maxRetries: 0,
      maxTokens: options.maxTokens ?? 4_000,
      temperature: 0,
      toolChoice: { type: 'function', function: { name: tool.name } },
    },
  )
  const durationMs = Math.round(performance.now() - startedAt)
  if (message.stopReason === 'error' || message.stopReason === 'aborted') {
    throw new JudgeError(judge, question.questionId, message.errorMessage ?? message.stopReason)
  }
  const call = message.content.find(
    (block): block is ToolCall => block.type === 'toolCall' && block.name === tool.name,
  )
  if (!call) {
    throw new JudgeError(judge, question.questionId, `no ${tool.name} tool call`)
  }
  return {
    questionId: question.questionId,
    promptVersion: question.promptVersion,
    provider: judge,
    modelId: message.model,
    inputHash: judgeInputHash(question, request.state),
    judgement: request.toJudgement(validatedArguments(request, call)),
    raw: call.arguments,
    usage: { inputTokens: message.usage.input, outputTokens: message.usage.output },
    durationMs,
  }
}
