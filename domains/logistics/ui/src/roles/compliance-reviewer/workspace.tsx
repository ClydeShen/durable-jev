import type { RoleWorkspaceProps } from '../../contracts'
import { type RoleWorkspaceFocus, RoleWorkspaceView } from '../../tasks/shared/role-workspace-view'

const focus: RoleWorkspaceFocus = {
  dataRole: 'compliance-reviewer',
  icon: 'shield',
  focusLabel: 'Controlled goods',
  focusDescription:
    'Signs off controlled cargo compliance (R13) and secondary quality dispositions (R20).',
  emptyHint: 'No open compliance sign-off tasks.',
}

export function Workspace(props: RoleWorkspaceProps) {
  return <RoleWorkspaceView {...props} focus={focus} />
}
