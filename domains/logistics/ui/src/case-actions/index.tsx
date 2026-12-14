import type { AgentClient, CaseActionsSlotProps } from '../contracts'
import { useTaskClient } from '../tasks/shared/task-client'
import { BusinessEventsCard } from './business-events-card'
import { CaseSummaryCard } from './case-summary-card'

export function CaseActions({
  detail,
  domain,
  executor,
  client: clientOverride,
}: CaseActionsSlotProps & { client?: AgentClient }) {
  const resolvedClient = useTaskClient(domain)
  const client = clientOverride ?? resolvedClient
  const ctx = { domain, executor, client }

  return (
    <div className="flex flex-col gap-4">
      <CaseSummaryCard detail={detail} domain={domain} />
      <BusinessEventsCard detail={detail} ctx={ctx} />
    </div>
  )
}
