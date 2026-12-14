import type { CaseSummary, DomainView, HumanTask, RuleInfo } from '@durable-jev/agent-api'
import { countOf } from '@durable-jev/agent-client'
import { Badge } from '../../components/ui/badge'
import { Button } from '../../components/ui/button'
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

export function partitionTasks(
  tasks: readonly HumanTask[],
  selectedCaseId: string | undefined,
): { currentTasks: HumanTask[]; otherTasks: HumanTask[] } {
  if (!selectedCaseId) return { currentTasks: [], otherTasks: [...tasks] }
  const currentTasks: HumanTask[] = []
  const otherTasks: HumanTask[] = []
  for (const task of tasks) {
    if (task.caseId === selectedCaseId) currentTasks.push(task)
    else otherTasks.push(task)
  }
  return { currentTasks, otherTasks }
}

export function groupTasksByCase(tasks: readonly HumanTask[]): [string, HumanTask[]][] {
  const groups = new Map<string, HumanTask[]>()
  for (const task of tasks) {
    const existing = groups.get(task.caseId)
    if (existing) existing.push(task)
    else groups.set(task.caseId, [task])
  }
  return [...groups.entries()]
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
          domain: props.domain,
          executor: props.executor,
          actor: props.actor,
        }),
      )}
    </div>
  )
}

function CaseStatusChip({
  summary,
  domain,
}: {
  summary: CaseSummary | undefined
  domain: DomainView
}) {
  if (!summary) return null
  return <Badge variant="info">{domain.statusLabels[summary.status] ?? summary.status}</Badge>
}

function CurrentOrderSection({
  selectedCaseId,
  currentTasks,
  totalTaskCount,
  summary,
  ruleMap,
  workspaceProps,
  emptyHint,
}: {
  selectedCaseId: string | undefined
  currentTasks: readonly HumanTask[]
  totalTaskCount: number
  summary: CaseSummary | undefined
  ruleMap: ReadonlyMap<string, RuleInfo>
  workspaceProps: RoleWorkspaceProps
  emptyHint: string
}) {
  if (!selectedCaseId) {
    if (totalTaskCount > 0) return null
    return (
      <Card>
        <CardContent className="text-sm text-muted-foreground">{emptyHint}</CardContent>
      </Card>
    )
  }

  const emptyMessage =
    totalTaskCount === 0
      ? emptyHint
      : `No open tasks for ${workspaceProps.roleLabel} on ${selectedCaseId}.`

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-semibold text-foreground">
            Current order · {selectedCaseId}
          </h3>
          <CaseStatusChip summary={summary} domain={workspaceProps.domain} />
        </div>
        <Badge variant={currentTasks.length > 0 ? 'primary' : 'neutral'}>
          {countOf(currentTasks.length, 'task')}
        </Badge>
      </div>
      {currentTasks.length > 0 ? (
        renderTaskList(currentTasks, ruleMap, workspaceProps)
      ) : (
        <Card>
          <CardContent className="text-sm text-muted-foreground">{emptyMessage}</CardContent>
        </Card>
      )}
    </div>
  )
}

function OtherOrdersSection({
  groups,
  caseMap,
  ruleMap,
  workspaceProps,
  heading,
}: {
  groups: readonly [string, HumanTask[]][]
  caseMap: ReadonlyMap<string, CaseSummary>
  ruleMap: ReadonlyMap<string, RuleInfo>
  workspaceProps: RoleWorkspaceProps
  heading: string
}) {
  if (groups.length === 0) return null
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-foreground">{heading}</h3>
        <Badge variant="neutral">{countOf(groups.length, 'order')}</Badge>
      </div>
      <div className="space-y-5">
        {groups.map(([caseId, caseTasks]) => (
          <div key={caseId} className="space-y-3 rounded-lg border border-border bg-muted/20 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold text-foreground">{caseId}</span>
                <CaseStatusChip summary={caseMap.get(caseId)} domain={workspaceProps.domain} />
                <Badge variant="primary">{countOf(caseTasks.length, 'task')}</Badge>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => workspaceProps.onSelectCase(caseId)}
              >
                <span>Open order</span>
                <Icon name="arrow-right" className="size-3.5" />
              </Button>
            </div>
            {renderTaskList(caseTasks, ruleMap, workspaceProps)}
          </div>
        ))}
      </div>
    </div>
  )
}

export function RoleWorkspaceView({
  focus,
  ...props
}: RoleWorkspaceProps & { focus: RoleWorkspaceFocus }) {
  const ruleMap = new Map(props.rules.map((rule) => [rule.ruleId, rule]))
  const caseMap = new Map(props.cases.map((entry) => [entry.caseId, entry]))
  const { currentTasks, otherTasks } = partitionTasks(props.tasks, props.selectedCaseId)
  const otherGroups = groupTasksByCase(otherTasks)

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
        <Badge variant={props.tasks.length > 0 ? 'primary' : 'neutral'}>
          {countOf(props.tasks.length, 'open task')}
        </Badge>
      </div>

      <CurrentOrderSection
        selectedCaseId={props.selectedCaseId}
        currentTasks={currentTasks}
        totalTaskCount={props.tasks.length}
        summary={props.selectedCaseId ? caseMap.get(props.selectedCaseId) : undefined}
        ruleMap={ruleMap}
        workspaceProps={props}
        emptyHint={focus.emptyHint}
      />

      <OtherOrdersSection
        groups={otherGroups}
        caseMap={caseMap}
        ruleMap={ruleMap}
        workspaceProps={props}
        heading={props.selectedCaseId ? 'Other orders' : 'Orders with open tasks'}
      />
    </section>
  )
}
