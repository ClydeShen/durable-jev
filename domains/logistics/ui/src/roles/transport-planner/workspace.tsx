import type { RoleWorkspaceProps } from '../../contracts'
import { RoleContextCard } from '../../tasks/shared/decision-context-view'
import { type RoleWorkspaceFocus, RoleWorkspaceView } from '../../tasks/shared/role-workspace-view'
import { useActionContext } from '../../tasks/shared/task-client'
import { ProposalPanel } from './proposal-panel'

const focus: RoleWorkspaceFocus = {
  dataRole: 'transport-planner',
  icon: 'arrow-right',
  focusLabel: 'Route & capacity',
  focusDescription: 'Confirms reroute proposals and monitors transport leg plans.',
  emptyHint: 'Select an order to review transport legs and reroute proposals.',
}

export function Workspace(props: RoleWorkspaceProps) {
  const ctx = useActionContext(props.actor, props.domain, props.executor)
  const primaryAction = props.detail ? (
    <div className="space-y-4">
      <ProposalPanel investigations={props.detail.investigations} ctx={ctx} />
      <RoleContextCard
        forRole="transportPlanner"
        detail={props.detail}
        domain={props.domain}
        rules={props.rules}
        icon="arrow-right"
        title="Transport plan"
        tooltip="Current legs, assigned carriers and vehicles, delivery window, and route rule checks."
      />
    </div>
  ) : undefined

  return <RoleWorkspaceView {...props} focus={focus} primaryAction={primaryAction} />
}
