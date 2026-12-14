import type { RoleWorkspaceProps } from '../../contracts'
import { type RoleWorkspaceFocus, RoleWorkspaceView } from '../../tasks/shared/role-workspace-view'

const focus: RoleWorkspaceFocus = {
  dataRole: 'commercial-manager',
  icon: 'clipboard',
  focusLabel: 'Credit & extra cost',
  focusDescription: 'Approves credit exceptions (R34) and extra-cost thresholds (R35).',
  emptyHint: 'No open commercial approval tasks.',
}

export function Workspace(props: RoleWorkspaceProps) {
  return <RoleWorkspaceView {...props} focus={focus} />
}
