import type {
  CaseDetail,
  CheckScope,
  DomainView,
  HumanTask,
  RuleInfo,
} from '@durable-jev/agent-api'
import type { ReactNode } from 'react'
import { Badge } from '../../components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card'
import { InfoTooltip } from '../../components/ui/tooltip'
import { buildTaskDecisionContext } from './decision-context'
import { DecisionContextPanel } from './decision-context-view'

function formatDeadline(timestamp: string): string {
  const parsed = new Date(timestamp)
  if (Number.isNaN(parsed.getTime())) return timestamp
  const formatted = parsed.toLocaleString('en-GB', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'UTC',
  })
  return `${formatted} UTC`
}

export function formatScope(scope: CheckScope, domain: DomainView): string {
  const info = domain.scopes[scope.kind]
  const entityId = info ? scope[info.idPath] : undefined
  if (info && entityId) return `${info.name} ${entityId}`
  const extra = Object.entries(scope)
    .filter(([key]) => key !== 'kind')
    .map(([, value]) => value)
  if (extra.length > 0) return `${scope.kind} ${extra.join(' ')}`
  if (scope.kind === 'order') return domain.caseName.singular
  return scope.kind
}

function guidanceTextOf(
  task: HumanTask,
  rule: RuleInfo | undefined,
  roleLabel: string,
  dueText: string,
): string {
  const parts = [
    `Required role: ${roleLabel}.`,
    `Bound to revision r${task.target.caseRevision}; due ${dueText}.`,
  ]
  if (task.approvalChain?.distinctActors) {
    parts.push('Four-eyes rule: each chain step requires a different operator.')
  }
  const firstClause = rule?.clause?.paragraphs[0]
  if (firstClause) parts.push(firstClause)
  return parts.join(' ')
}

export function TaskCardFrame({
  task,
  rule,
  rules,
  detail,
  domain,
  children,
}: {
  task: HumanTask
  rule?: RuleInfo
  rules?: readonly RuleInfo[]
  detail?: CaseDetail
  domain: DomainView
  children: ReactNode
}) {
  const roleLabel = domain.roleLabels[task.requiredRole] ?? task.requiredRole
  const dueText = formatDeadline(task.expiresAt)
  const guidance = guidanceTextOf(task, rule, roleLabel, dueText)
  const isOperation = task.taskType === 'OPERATION'
  const context = detail ? buildTaskDecisionContext({ task, detail, domain, rules }) : undefined

  return (
    <Card data-task-id={task.humanTaskId} data-rule-id={task.ruleId} data-case-id={task.caseId}>
      <CardHeader className="flex-wrap gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <Badge variant="primary">{task.ruleId}</Badge>
          <CardTitle className="truncate">{rule?.title ?? task.ruleId}</CardTitle>
          <InfoTooltip label={roleLabel} description={guidance} />
        </div>
        <Badge variant={isOperation ? 'info' : 'warning'}>
          {isOperation ? 'Field operation' : 'Approval'}
        </Badge>
      </CardHeader>
      <CardContent className="space-y-4">
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 rounded-md border border-border/60 bg-muted/40 px-3 py-2.5 text-xs sm:grid-cols-3">
          <div>
            <dt className="text-muted-foreground">Order</dt>
            <dd className="font-medium text-foreground">{task.caseId}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Scope</dt>
            <dd className="font-medium text-foreground">{formatScope(task.scope, domain)}</dd>
          </div>
          {task.approvalChain && (
            <div>
              <dt className="text-muted-foreground">Approval chain</dt>
              <dd className="font-medium text-foreground">
                Step {task.approvalChain.stepIndex + 1} of {task.approvalChain.stepCount} (
                {task.approvalChain.mode})
              </dd>
            </div>
          )}
          <div>
            <dt className="text-muted-foreground">Due</dt>
            <dd className="font-medium text-foreground">{dueText}</dd>
          </div>
        </dl>
        {context && <DecisionContextPanel context={context} />}
        {children}
      </CardContent>
    </Card>
  )
}
