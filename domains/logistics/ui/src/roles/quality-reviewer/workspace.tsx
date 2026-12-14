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
    <article className="space-y-4" data-role="quality-reviewer">
      <h2 className="text-base font-semibold text-foreground">
        {roleLabel} · {tasks.length}
      </h2>
      {tasks.map((task) =>
        renderTaskForm({
          task,
          rule: rules.find((r) => r.ruleId === task.ruleId),
          domain,
          executor,
        }),
      )}
    </article>
  )
}
