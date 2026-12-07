import type { AgentStatus } from './routes.js'

export function declaredCard(
  declaration: { name: string; description: string },
  url: string,
): AgentStatus['card'] {
  return { name: declaration.name, description: declaration.description, url }
}
