import type { Actor, DomainView } from '@durable-jev/agent-api'
import { createAgentClient } from '@durable-jev/agent-client'
import { createContext, type ReactNode, useContext, useMemo } from 'react'
import type { ActionExecutor, AgentClient } from '../../contracts'

const TaskClientContext = createContext<AgentClient | undefined>(undefined)

export function TaskClientProvider({
  client,
  children,
}: {
  client: AgentClient
  children?: ReactNode
}) {
  return <TaskClientContext.Provider value={client}>{children}</TaskClientContext.Provider>
}

export function useTaskClient(domain: DomainView): AgentClient {
  const provided = useContext(TaskClientContext)
  const fallback = useMemo(
    () => createAgentClient({ getRefusalTexts: () => domain.refusalTexts }),
    [domain.refusalTexts],
  )
  return provided ?? fallback
}

export function useActionContext(
  actor: Actor,
  domain: DomainView,
  executor: ActionExecutor,
): { actor: Actor; domain: DomainView; executor: ActionExecutor; client: AgentClient } {
  const client = useTaskClient(domain)
  return { actor, domain, executor, client }
}
