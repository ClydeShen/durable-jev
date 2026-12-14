import type { CaseSummary, DomainView, HumanTask, RuleInfo } from '@durable-jev/agent-api'
import { countOf } from '@durable-jev/agent-client'
import type { ReactNode } from 'react'
import { Badge } from '../../components/ui/badge'
import { Card, CardContent } from '../../components/ui/card'
import { Icon, type IconName } from '../../components/ui/icon'
import { InfoTooltip } from '../../components/ui/tooltip'
import type { RoleWorkspaceProps } from '../../contracts'

export interface RoleWorkspaceFocus {
  readonly dataRole: string
  readonly icon: IconName
  readonly focusLabel: string
  readonly focusDescription: string
  readonly emptyHint: string
}

export function tasksForCase(
  tasks: readonly HumanTask[],
  selectedCaseId: string | undefined,
): HumanTask[] {
  if (!selectedCaseId) return []
  return tasks.filter((task) => task.caseId === selectedCaseId)
}

function renderTaskList(
  tasks: readonly HumanTask[],
  ruleMap: ReadonlyMap<string, RuleInfo>,
  props: RoleWorkspaceProps,
) {
  return (
    <div className="space-y-3">
      {tasks.map((task) =>
        props.renderTaskForm({
          task,
          rule: ruleMap.get(task.ruleId),
          rules: props.rules,
          detail: props.detail,
          domain: props.domain,
          executor: props.executor,
          actor: props.actor,
        }),
      )}
    </div>
  )
}

function CaseStatusChip({ status, domain }: { status: string | undefined; domain: DomainView }) {
  if (!status) return null
  return <Badge variant="info">{domain.statusLabels[status] ?? status}</Badge>
}

function CurrentOrderSection({
  selectedCaseId,
  currentTasks,
  summary,
  ruleMap,
  workspaceProps,
  emptyHint,
  primaryAction,
}: {
  selectedCaseId: string | undefined
  currentTasks: readonly HumanTask[]
  summary: CaseSummary | undefined
  ruleMap: ReadonlyMap<string, RuleInfo>
  workspaceProps: RoleWorkspaceProps
  emptyHint: string
  primaryAction?: ReactNode
}) {
  if (!selectedCaseId) {
    return (
      <Card>
        <CardContent className="text-sm text-muted-foreground">{emptyHint}</CardContent>
      </Card>
    )
  }

  const orderStatus = workspaceProps.detail?.status ?? summary?.status

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-semibold text-foreground">
            Current order · {selectedCaseId}
          </h3>
          <CaseStatusChip status={orderStatus} domain={workspaceProps.domain} />
        </div>
        <Badge variant={currentTasks.length > 0 ? 'primary' : 'neutral'}>
          {countOf(currentTasks.length, 'task')}
        </Badge>
      </div>
      {primaryAction}
      {currentTasks.length > 0 && renderTaskList(currentTasks, ruleMap, workspaceProps)}
      {currentTasks.length === 0 && !primaryAction && (
        <Card>
          <CardContent className="text-sm text-muted-foreground">
            No open tasks for {workspaceProps.roleLabel} on {selectedCaseId}.
          </CardContent>
        </Card>
      )}
    </div>
  )
}

export function RoleWorkspaceView({
  focus,
  primaryAction,
  ...props
}: RoleWorkspaceProps & { focus: RoleWorkspaceFocus; primaryAction?: ReactNode }) {
  const ruleMap = new Map(props.rules.map((rule) => [rule.ruleId, rule]))
  const caseMap = new Map(props.cases.map((entry) => [entry.caseId, entry]))
  const currentTasks = tasksForCase(props.tasks, props.selectedCaseId)

  return (
    <section className="space-y-5" data-role={focus.dataRole}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Icon name={focus.icon} className="size-4 text-primary" />
          <h2 className="text-base font-semibold tracking-tight text-foreground">
            {props.roleLabel}
          </h2>
          <Badge variant="neutral">{focus.focusLabel}</Badge>
          <InfoTooltip label={props.roleLabel} description={focus.focusDescription} />
        </div>
        <Badge variant={currentTasks.length > 0 ? 'primary' : 'neutral'}>
          {countOf(currentTasks.length, 'open task')}
        </Badge>
      </div>

      <CurrentOrderSection
        selectedCaseId={props.selectedCaseId}
        currentTasks={currentTasks}
        summary={props.selectedCaseId ? caseMap.get(props.selectedCaseId) : undefined}
        ruleMap={ruleMap}
        workspaceProps={props}
        emptyHint={focus.emptyHint}
        primaryAction={primaryAction}
      />
    </section>
  )
}
