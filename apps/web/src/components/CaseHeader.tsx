import { countOf, valueAt } from '@durable-jev/agent-client'
import type { CaseDetail } from '../api'
import { useDomain } from '../domain-context'
import { CaseStatusBadge, RoleChip } from './chips'
import { IconButton } from './ui'

interface Props {
  detail: CaseDetail
  onReset(): void
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="stat">
      <span className="stat-value">{value}</span>
      <span className="stat-label">{label}</span>
    </div>
  )
}

function factOf(caseData: object, fact: { path: string; unit?: string }) {
  const value = valueAt(caseData, fact.path)
  const shown = Array.isArray(value) ? value.length : String(value ?? '')
  return typeof shown === 'number' && fact.unit ? countOf(shown, fact.unit) : String(shown)
}

export function CaseHeader({ detail, onReset }: Props) {
  const { caseFacts } = useDomain()
  return (
    <section className="case-header">
      <div className="case-title">
        <h2>{detail.caseId}</h2>
        <CaseStatusBadge status={detail.status} />
        <div className="case-title-actions">
          <IconButton icon="reset" label="Reset this case" onClick={onReset} />
        </div>
      </div>
      <p className="story">{detail.story}</p>
      <div className="case-facts">
        <Stat label="Revision" value={`r${detail.caseRevision}`} />
        {caseFacts.map((fact) => (
          <Stat key={fact.path} label={fact.label} value={factOf(detail.caseData, fact)} />
        ))}
        <div className="stat">
          <span className="stat-value chips">
            {detail.waitingOn.length === 0
              ? '—'
              : detail.waitingOn.map((role) => <RoleChip key={role} forRole={role} />)}
          </span>
          <span className="stat-label">Waiting for</span>
        </div>
      </div>
    </section>
  )
}
