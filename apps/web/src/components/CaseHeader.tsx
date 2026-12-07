import type { Actor, CaseDetail } from '../api'
import { useDomain } from '../domain-context'
import { valueAt } from '../entry-paths'
import { countOf } from '../labels'
import { CaseStatusBadge, RoleChip } from './chips'
import { DemoActions } from './DemoActions'
import { IconButton } from './ui'

interface Props {
  detail: CaseDetail
  actor: Actor
  onComplete(): void
  onRevise(index: number): void
  onReportIncident(index: number): void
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

export function CaseHeader({
  detail,
  actor,
  onComplete,
  onRevise,
  onReportIncident,
  onReset,
}: Props) {
  const { completion, caseFacts } = useDomain()
  const canComplete = actor.role === completion?.role && detail.status === 'READY'
  return (
    <section className="case-header">
      <div className="case-title">
        <h2>{detail.caseId}</h2>
        <CaseStatusBadge status={detail.status} />
        <div className="case-title-actions">
          {canComplete && (
            <button type="button" className="primary-action" onClick={onComplete}>
              {completion?.label}
            </button>
          )}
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
        <DemoActions detail={detail} onRevise={onRevise} onReportIncident={onReportIncident} />
      </div>
    </section>
  )
}
