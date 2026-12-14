import { countOf } from '@durable-jev/agent-client'
import type { CaseSummary } from '../api'
import { useDomain } from '../domain-context'
import { hueOf } from '../labels'
import { CaseStatusBadge } from './chips'

interface Props {
  cases: CaseSummary[]
  selected?: string
  onSelect(caseId: string): void
}

export function CaseList({ cases, selected, onSelect }: Props) {
  const { roleLabels } = useDomain()
  return (
    <nav className="case-list">
      <div className="case-list-heading">
        <h2>Cases</h2>
      </div>
      {cases.map((summary) => (
        <button
          type="button"
          key={summary.caseId}
          className={summary.caseId === selected ? 'case selected' : 'case'}
          onClick={() => onSelect(summary.caseId)}
        >
          <strong className="case-id">{summary.caseId}</strong>
          <CaseStatusBadge status={summary.status} />
          <span className="case-roles">
            <span className="case-roles-count">
              {summary.waitingOn.length > 0
                ? `Waiting on ${countOf(summary.waitingOn.length, 'role')}`
                : 'No open tasks'}
            </span>
            {summary.waitingOn.map((role) => (
              <span
                key={role}
                className="entity-dot"
                data-hue={hueOf(role)}
                title={roleLabels[role]}
              />
            ))}
          </span>
        </button>
      ))}
    </nav>
  )
}
