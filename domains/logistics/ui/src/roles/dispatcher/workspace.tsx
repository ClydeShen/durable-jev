import type { RoleWorkspaceProps } from '../../contracts'
import { type RoleWorkspaceFocus, RoleWorkspaceView } from '../../tasks/shared/role-workspace-view'

const focus: RoleWorkspaceFocus = {
  dataRole: 'dispatcher',
  icon: 'check',
  focusLabel: 'Final release',
  focusDescription:
    'Releases orders once R40 passes; uses the order actions panel when an order can be released.',
  emptyHint: 'No open human tasks; use the order actions panel when an order can be released.',
}

export function Workspace(props: RoleWorkspaceProps) {
  return <RoleWorkspaceView {...props} focus={focus} />
}
