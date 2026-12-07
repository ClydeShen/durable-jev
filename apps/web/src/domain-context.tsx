import type { DomainView } from '@durable-jev/agent-api'
import { createContext, useContext } from 'react'

export const DomainContext = createContext<DomainView | undefined>(undefined)

export function useDomain(): DomainView {
  const domain = useContext(DomainContext)
  if (!domain) throw new Error('the domain is not loaded')
  return domain
}

export const capitalised = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)
