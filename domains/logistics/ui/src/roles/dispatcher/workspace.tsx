import type { RoleWorkspaceProps } from '../../contracts'

export function Workspace({
  roleLabel,
  tasks,
  rules,
  domain,
  executor,
  renderTaskForm,
}: RoleWorkspaceProps) {
  return (
    <div className="flex flex-col gap-3" data-role="dispatcher">
      <h2 className="text-base font-semibold text-foreground">
        {roleLabel} — {tasks.length}
      </h2>
      {tasks.map((task) =>
        renderTaskForm({
          task,
          rule: rules.find((rule) => rule.ruleId === task.ruleId),
          domain,
          executor,
        }),
      )}
    </div>
  )
}
