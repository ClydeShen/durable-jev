import type { CheckStatus, DomainView } from '@durable-jev/agent-api'
import type { Actor, Investigation } from '../api'
import { useDomain } from '../domain-context'
import { valueAt } from '../entry-paths'
import { checkStatusLabels, moneyOf } from '../labels'
import { Badge, Chip, InvestigationBadge, RoleChip, Tag } from './chips'
import { Field, Fields } from './ui'

type ProposalField = NonNullable<DomainView['investigation']>['proposalFields'][number]

interface Check {
  ruleId: string
  title: string
  scope: string
  status: CheckStatus
}

const time = (timestamp: string) => `${timestamp.slice(5, 10)} ${timestamp.slice(11, 16)} UTC`

function Value({ field, value }: { field: ProposalField; value: unknown }) {
  if (field.format === 'chip') return <Chip>{String(value)}</Chip>
  if (field.format === 'money') return <>{moneyOf(Number(value))}</>
  if (field.format === 'time') return <>{time(String(value))}</>
  if (field.format === 'checks') {
    return (
      <span className="chips">
        {(value as Check[]).map((check) => (
          <Badge
            key={`${check.ruleId}@${check.scope}`}
            tone={check.status}
            title={`${check.title}: ${checkStatusLabels[check.status]}`}
          >
            {check.ruleId}
          </Badge>
        ))}
      </span>
    )
  }
  return <>{String(value)}</>
}

function Proposal({ proposal, fields }: { proposal: object; fields: ProposalField[] }) {
  const reasoning = fields.filter((field) => field.format === 'reasoning')
  return (
    <>
      <Fields>
        {fields
          .filter((field) => field.format !== 'reasoning')
          .map((field) => (
            <Field key={field.path} label={field.label}>
              <Value field={field} value={valueAt(proposal, field.path)} />
            </Field>
          ))}
      </Fields>
      {reasoning.map((field) => (
        <blockquote key={field.path}>
          <span className="quote-label">{field.label}</span>
          {String(valueAt(proposal, field.path))}
        </blockquote>
      ))}
    </>
  )
}

interface Props {
  investigations: Investigation[]
  actor: Actor
  onDecide(investigation: Investigation, type: 'confirm' | 'reject'): void
}

const filled = (template: string, incident: object) =>
  template.replace(/\{([^}]+)\}/g, (_match, path: string) => String(valueAt(incident, path) ?? ''))

export function InvestigationPanel({ investigations, actor, onDecide }: Props) {
  const { investigation: words } = useDomain()
  if (!words) return null
  return (
    <section className="investigations">
      {investigations.map((investigation) => {
        const canDecide = investigation.status === 'PROPOSED' && actor.role === words.deciderRole
        return (
          <article key={investigation.investigationId} className="investigation">
            <header>
              <strong>Investigation</strong>
              <Tag>{words.agentLabel}</Tag>
              <InvestigationBadge status={investigation.status} />
            </header>
            <p className="investigation-lead">{filled(words.lead, investigation.incident)}</p>
            {investigation.status === 'RUNNING' && <p className="muted">Investigating…</p>}
            {investigation.proposal && (
              <Proposal proposal={investigation.proposal} fields={words.proposalFields} />
            )}
            {investigation.escalation && (
              <blockquote>
                <span className="quote-label">Handed to a person because</span>
                {investigation.escalation}
              </blockquote>
            )}
            {investigation.decidedBy && (
              <Fields>
                <Field label="Decided by">
                  <RoleChip forRole={investigation.decidedBy.role} />
                </Field>
              </Fields>
            )}
            {canDecide && (
              <div className="actions">
                <button type="button" onClick={() => onDecide(investigation, 'confirm')}>
                  {words.confirmLabel}
                </button>
                <button
                  type="button"
                  className="secondary"
                  onClick={() => onDecide(investigation, 'reject')}
                >
                  Reject
                </button>
              </div>
            )}
            {investigation.status === 'PROPOSED' && !canDecide && (
              <p className="muted">
                Awaiting <RoleChip forRole={words.deciderRole} />
              </p>
            )}
          </article>
        )
      })}
    </section>
  )
}
