import type { HumanTask } from '@durable-jev/agent-api'
import { countOf } from '@durable-jev/agent-client'
import type { RuleInfo } from '../api'
import { Chip, RoleChip, Tag } from './chips'
import { Field, Fields } from './ui'

const deadline = (timestamp: string) =>
  new Date(timestamp).toLocaleString('en-GB', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })

interface TaskCardProps {
  task: HumanTask
  ruleTitle?: string
  onShowRule(): void
}

function TaskCard({ task, ruleTitle, onShowRule }: TaskCardProps) {
  const operation = task.taskType === 'OPERATION'
  return (
    <li className="task">
      <header className="task-header">
        <Chip onClick={onShowRule} title="Show this rule in the rule graph">
          {task.ruleId}
        </Chip>
        <Tag>{operation ? 'Field operation' : 'Approval'}</Tag>
      </header>
      {ruleTitle && <p className="task-title">{ruleTitle}</p>}
      <Fields>
        <Field label="Role">
          <RoleChip forRole={task.requiredRole} />
        </Field>
        {task.approvalChain && (
          <Field label="Approval step">
            Step {task.approvalChain.stepIndex + 1} of {task.approvalChain.stepCount}
          </Field>
        )}
        <Field label="Due">{deadline(task.expiresAt)}</Field>
      </Fields>
      <div className="task-actions">
        <button type="button" className="link-action" onClick={onShowRule}>
          Show rule
        </button>
      </div>
    </li>
  )
}

interface Props {
  tasks: HumanTask[]
  rules: RuleInfo[]
  caseId?: string
  message?: string
  onShowRule(caseId: string, ruleId: string): void
  onSelectCase(caseId: string): void
}

function OtherCases({
  tasks,
  titles,
  onSelectCase,
  onShowRule,
}: {
  tasks: readonly HumanTask[]
  titles: ReadonlyMap<string, string>
  onSelectCase(caseId: string): void
  onShowRule(caseId: string, ruleId: string): void
}) {
  if (tasks.length === 0) return null
  const byCase = Map.groupBy(tasks, (task) => task.caseId)
  return (
    <details className="other-cases">
      <summary>{countOf(tasks.length, 'task')} in other cases</summary>
      <ul>
        {[...byCase].map(([otherCaseId, caseTasks]) => (
          <li key={otherCaseId}>
            <Chip onClick={() => onSelectCase(otherCaseId)} title="Switch to this case">
              {otherCaseId} {caseTasks.length}
            </Chip>
            <ul>
              {caseTasks.map((task) => (
                <li key={task.humanTaskId}>
                  <Chip
                    onClick={() => onShowRule(task.caseId, task.ruleId)}
                    title="Show this rule in its case"
                  >
                    {task.ruleId}
                  </Chip>
                  <RoleChip forRole={task.requiredRole} />
                  <span>{titles.get(task.ruleId)}</span>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </details>
  )
}

export function TaskPanel(props: Props) {
  const { tasks, rules, caseId, message, onShowRule, onSelectCase } = props
  const titles = new Map(rules.map((rule) => [rule.ruleId, rule.title]))
  const own = tasks.filter((task) => task.caseId === caseId)
  const others = tasks.filter((task) => task.caseId !== caseId)
  return (
    <section className="task-panel">
      <h2>
        Open tasks
        <span className="count">{own.length}</span>
      </h2>
      {message && (
        <p className="message" role="status">
          {message}
        </p>
      )}
      {own.length === 0 ? (
        <p className="empty">No tasks in this case</p>
      ) : (
        <ul>
          {own.map((task) => (
            <TaskCard
              key={task.humanTaskId}
              task={task}
              ruleTitle={titles.get(task.ruleId)}
              onShowRule={() => onShowRule(task.caseId, task.ruleId)}
            />
          ))}
        </ul>
      )}
      <OtherCases
        tasks={others}
        titles={titles}
        onSelectCase={onSelectCase}
        onShowRule={onShowRule}
      />
    </section>
  )
}
