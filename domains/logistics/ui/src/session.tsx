import type { Actor, DomainView, Role } from '@durable-jev/agent-api'
import { AgentApiError, createAgentClient, rolesOf } from '@durable-jev/agent-client'
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import type { SessionRole, SessionState } from './contracts'

const SessionContext = createContext<SessionState | undefined>(undefined)

export function SessionProvider({ children }: { children: ReactNode }) {
  const [domain, setDomain] = useState<DomainView>()
  const [actorRole, setActorRole] = useState<Role>()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string>()
  const domainRef = useRef<DomainView | undefined>(undefined)
  domainRef.current = domain

  const client = useMemo(
    () => createAgentClient({ getRefusalTexts: () => domainRef.current?.refusalTexts ?? {} }),
    [],
  )

  useEffect(() => {
    let active = true
    setLoading(true)
    void client
      .domain()
      .then((loaded) => {
        if (!active) return
        setDomain(loaded)
        setError(undefined)
      })
      .catch((failure: unknown) => {
        if (!active) return
        const message =
          failure instanceof AgentApiError || failure instanceof Error
            ? failure.message
            : String(failure)
        setError(message)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [client])

  const roles = useMemo<readonly SessionRole[]>(() => {
    if (!domain) return []
    return rolesOf(domain).map((role) => ({
      role,
      label: domain.roleLabels[role] ?? role,
      operatorId: domain.operators.byRole[role] ?? role,
    }))
  }, [domain])

  const actor = useMemo<Actor | undefined>(() => {
    if (!domain || !actorRole) return undefined
    return { role: actorRole, id: domain.operators.byRole[actorRole] ?? actorRole }
  }, [domain, actorRole])

  const signIn = useCallback((role: Role) => {
    setActorRole(role)
  }, [])

  const signOut = useCallback(() => {
    setActorRole(undefined)
  }, [])

  const value = useMemo<SessionState>(
    () => ({ domain, actor, roles, client, loading, error, signIn, signOut }),
    [domain, actor, roles, client, loading, error, signIn, signOut],
  )

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}

export function useSession(): SessionState {
  const value = useContext(SessionContext)
  if (!value) throw new Error('useSession must be used inside SessionProvider')
  return value
}
