import type { RoleWorkspaceProps } from '../../contracts'
import { type RoleWorkspaceFocus, RoleWorkspaceView } from '../../tasks/shared/role-workspace-view'

const focus: RoleWorkspaceFocus = {
  dataRole: 'warehouse-operator',
  icon: 'package',
  focusLabel: 'Warehouse operations',
  focusDescription:
    'Records repackaging (R21), temperature retests (R22), loading scans (R39), and clinic delivery notes (CUST-MEDI-5).',
  emptyHint: 'No open warehouse operation tasks.',
}

export function Workspace(props: RoleWorkspaceProps) {
  return <RoleWorkspaceView {...props} focus={focus} />
}
