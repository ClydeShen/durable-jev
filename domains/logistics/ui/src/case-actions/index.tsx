import type { DomainView } from '@durable-jev/agent-api'
import { createAgentClient } from '@durable-jev/agent-client'
import { useMemo } from 'react'
import type { AgentClient, CaseActionsSlotProps, SessionState } from '../contracts'
import { useSession } from '../session'
import { BusinessEventsCard } from './business-events-card'
import { CaseSummaryCard } from './case-summary-card'
import { ProposalPanel } from './proposal-panel'

function readOptionalSession(readSession: () => SessionState): SessionState | undefined {
  try {
    return readSession()
  } catch {
    return undefined
  }
}

function useCaseActionsClient(domain: DomainView, override?: AgentClient): AgentClient {
  const session = readOptionalSession(useSession)
  const fallback = useMemo(
    () => createAgentClient({ getRefusalTexts: () => domain.refusalTexts }),
    [domain.refusalTexts],
  )
  return override ?? session?.client ?? fallback
}

export function CaseActions({
  detail,
  actor,
  domain,
  executor,
  client: clientOverride,
}: CaseActionsSlotProps & { client?: AgentClient }) {
  const client = useCaseActionsClient(domain, clientOverride)
  const ctx = { actor, domain, executor, client }

  return (
    <div className="flex flex-col gap-4">
      <CaseSummaryCard detail={detail} ctx={ctx} />
      <ProposalPanel investigations={detail.investigations} ctx={ctx} />
      <BusinessEventsCard detail={detail} ctx={ctx} />
    </div>
  )
}
