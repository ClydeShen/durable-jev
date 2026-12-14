import type { RoleWorkspaceProps } from '../../contracts'
import { type RoleWorkspaceFocus, RoleWorkspaceView } from '../../tasks/shared/role-workspace-view'

const focus: RoleWorkspaceFocus = {
  dataRole: 'quality-reviewer',
  icon: 'alert',
  focusLabel: 'Cold-chain quality',
  focusDescription: 'Approves quality dispositions (R20) and cold-chain compliance steps (R13).',
  emptyHint: 'No open quality disposition tasks.',
}

export function Workspace(props: RoleWorkspaceProps) {
  return <RoleWorkspaceView {...props} focus={focus} />
}
