import { defaultRefusalMessages } from './labels.js'

export interface RefusalMessageInput {
  reason?: string
  serverMessage?: string
  error?: string
  statusText: string
  domainRefusalTexts?: Readonly<Record<string, string>>
}

export class AgentApiError extends Error {
  readonly status: number
  readonly reason?: string
  readonly serverMessage?: string

  constructor(message: string, status: number, reason?: string, serverMessage?: string) {
    super(message)
    this.name = 'AgentApiError'
    this.status = status
    this.reason = reason
    this.serverMessage = serverMessage
  }
}

export function resolveRefusalMessage(input: RefusalMessageInput): string {
  const domainText = input.reason ? input.domainRefusalTexts?.[input.reason] : undefined
  if (domainText) return domainText
  if (input.serverMessage) return input.serverMessage
  const fallbackText = input.reason ? defaultRefusalMessages[input.reason] : undefined
  if (fallbackText) return fallbackText
  return input.error || input.statusText
}
