import type { RoleWorkspaceProps } from '../../contracts'
import { type RoleWorkspaceFocus, RoleWorkspaceView } from '../../tasks/shared/role-workspace-view'

const focus: RoleWorkspaceFocus = {
  dataRole: 'transport-planner',
  icon: 'arrow-right',
  focusLabel: 'Route & capacity',
  focusDescription: 'Confirms reroute proposals and monitors transport leg tasks.',
  emptyHint: 'No open transport planning tasks.',
}

export function Workspace(props: RoleWorkspaceProps) {
  return <RoleWorkspaceView {...props} focus={focus} />
}
