import type { Actor, DomainView, Role } from '@durable-jev/agent-api'
import {
  type ComponentType,
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react'
import { useActionExecutor } from './actions'
import { CaseActions } from './case-actions/index'
import { Badge } from './components/ui/badge'
import { Button } from './components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from './components/ui/card'
import { Icon } from './components/ui/icon'
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from './components/ui/menu'
import { SelectField } from './components/ui/select'
import { StatusBanner } from './components/ui/status-banner'
import { Tabs, TabsContent, TabsList, TabsTrigger } from './components/ui/tabs'
import { ToastViewport } from './components/ui/toast'
import { InfoTooltip } from './components/ui/tooltip'
import type { ActionExecutor, RoleWorkspaceProps, SessionRole, TaskFormProps } from './contracts'
import { useCaseDetail, useCases, useRoleTasks, useRules } from './data'
import { OrderEntry } from './entry/index'
import { SessionProvider, useSession } from './session'
import { DefaultTaskForm } from './tasks/default'
import { TaskClientProvider } from './tasks/shared/task-client'

interface TaskFormModule {
  TaskForm?: ComponentType<TaskFormProps>
  default?: ComponentType<TaskFormProps>
}

const workspaceModules = import.meta.glob<ComponentType<RoleWorkspaceProps>>(
  './roles/*/workspace.tsx',
  { eager: true, import: 'Workspace' },
)

const taskModules = import.meta.glob<TaskFormModule>(['./tasks/*.tsx', '!./tasks/default.tsx'], {
  eager: true,
})

function toKebabRole(role: string): string {
  return role.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase()
}

function resolveWorkspace(role: Role): ComponentType<RoleWorkspaceProps> | undefined {
  return workspaceModules[`./roles/${toKebabRole(role)}/workspace.tsx`]
}

function resolveTaskForm(ruleId: string): ComponentType<TaskFormProps> {
  const mod = taskModules[`./tasks/${ruleId.toLowerCase()}.tsx`]
  return mod?.TaskForm ?? mod?.default ?? DefaultTaskForm
}

function ThemeToggle({ dark, onToggle }: { dark: boolean; onToggle(): void }) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}
      onClick={onToggle}
    >
      <Icon name={dark ? 'sun' : 'moon'} />
    </Button>
  )
}

export function RoleSignInScreen({
  domain,
  roles,
  onSignIn,
  dark,
  onToggleTheme,
}: {
  domain: DomainView
  roles: readonly SessionRole[]
  onSignIn(role: Role): void
  dark: boolean
  onToggleTheme(): void
}) {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-2.5">
            <Icon name="package" className="size-5 text-primary" />
            <h1 className="text-lg font-semibold tracking-tight">Logistics Operations</h1>
            <InfoTooltip
              label="Role sign-in"
              description={`Select a declared ${domain.caseName.singular} role to open its workspace.`}
            />
          </div>
          <ThemeToggle dark={dark} onToggle={onToggleTheme} />
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-6 py-10">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {roles.map((item) => (
            <div key={item.role} data-role={toKebabRole(item.role)}>
              <Card className="flex h-full flex-col justify-between border-t-[3px] border-t-primary bg-card transition-colors duration-200">
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <span
                      className="size-2.5 shrink-0 rounded-full bg-primary"
                      aria-hidden="true"
                    />
                    <CardTitle>{item.label}</CardTitle>
                  </div>
                  <Badge variant="primary">{item.operatorId}</Badge>
                </CardHeader>
                <CardContent className="flex justify-end pt-4">
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={() => onSignIn(item.role)}
                  >
                    <span>Sign in</span>
                    <Icon name="arrow-right" className="size-3.5" />
                  </Button>
                </CardContent>
              </Card>
            </div>
          ))}
        </div>
      </main>
    </div>
  )
}

function WorkspaceHeader({
  actor,
  roleLabel,
  roles,
  caseOptions,
  selectedCaseId,
  onSelectCase,
  onNewOrder,
  onSwitchRole,
  onSignOut,
  dark,
  onToggleTheme,
}: {
  actor: Actor
  roleLabel: string
  roles: readonly SessionRole[]
  caseOptions: readonly { value: string; label: string }[]
  selectedCaseId?: string
  onSelectCase(caseId: string): void
  onNewOrder(): void
  onSwitchRole(role: Role): void
  onSignOut(): void
  dark: boolean
  onToggleTheme(): void
}) {
  return (
    <header className="sticky top-0 z-30 border-b border-border border-t-[3px] border-t-primary bg-card transition-colors duration-200">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-6 py-3">
        <div className="flex items-center gap-3">
          <Icon name="package" className="size-5 text-primary" />
          <h1 className="text-base font-semibold tracking-tight text-foreground">Logistics</h1>
          <Button type="button" variant="accent" size="sm" onClick={onNewOrder}>
            <Icon name="plus" className="size-3.5" />
            <span>New order</span>
          </Button>
          {caseOptions.length > 0 && (
            <SelectField
              ariaLabel="Select order"
              placeholder="Select order"
              value={selectedCaseId}
              options={caseOptions}
              onValueChange={onSelectCase}
              className="w-60"
            />
          )}
        </div>
        <div className="flex items-center gap-2">
          <ThemeToggle dark={dark} onToggle={onToggleTheme} />
          <Menu>
            <MenuTrigger
              render={
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="border-role-border bg-role-surface/60 hover:bg-role-surface"
                >
                  <span className="size-2 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                  <span>{roleLabel}</span>
                  <Badge variant="primary">{actor.id}</Badge>
                  <Icon name="chevron-down" className="size-3.5 text-muted-foreground" />
                </Button>
              }
            />
            <MenuContent align="end">
              {roles.map((item) => (
                <MenuItem
                  key={item.role}
                  value={item.role}
                  label={item.label}
                  onSelect={() => onSwitchRole(item.role)}
                >
                  <span data-role={toKebabRole(item.role)} className="flex items-center gap-2">
                    <span className="size-2 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                    <span>{item.label}</span>
                  </span>
                  <span className="text-xs text-muted-foreground">{item.operatorId}</span>
                </MenuItem>
              ))}
              <MenuSeparator />
              <MenuItem value="sign-out" label="Sign out" destructive onSelect={onSignOut}>
                <span>Sign out</span>
                <Icon name="log-out" className="size-3.5" />
              </MenuItem>
            </MenuContent>
          </Menu>
        </div>
      </div>
    </header>
  )
}

function OrdersGrid({
  cases,
  statusLabels,
  onOpenOrder,
}: {
  cases: readonly { caseId: string; status: string; story: string }[]
  statusLabels: Readonly<Record<string, string>>
  onOpenOrder(caseId: string): void
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {cases.map((item) => (
        <Card key={item.caseId}>
          <CardHeader>
            <CardTitle>{item.caseId}</CardTitle>
            <Badge variant="info">{statusLabels[item.status] ?? item.status}</Badge>
          </CardHeader>
          <CardContent className="flex items-center justify-between gap-3 pt-4">
            <span className="truncate text-xs text-muted-foreground">{item.story}</span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOpenOrder(item.caseId)}
            >
              Open
            </Button>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

function WorkspaceTabs({
  activeTab,
  onTabChange,
  actor,
  roleLabel,
  RoleWorkspace,
  tasks,
  cases,
  activeCaseId,
  detail,
  rules,
  domain,
  executor,
  onSelectCase,
  renderTaskForm,
}: {
  activeTab: string
  onTabChange(tab: string): void
  actor: Actor
  roleLabel: string
  RoleWorkspace?: ComponentType<RoleWorkspaceProps>
  tasks: ReturnType<typeof useRoleTasks>
  cases: ReturnType<typeof useCases>
  activeCaseId?: string
  detail: ReturnType<typeof useCaseDetail>
  rules: ReturnType<typeof useRules>
  domain: DomainView
  executor: ActionExecutor
  onSelectCase(caseId: string): void
  renderTaskForm(props: TaskFormProps): ReactNode
}) {
  return (
    <Tabs value={activeTab} onValueChange={(next) => next && onTabChange(next)}>
      <TabsList>
        <TabsTrigger value="workspace">Workspace</TabsTrigger>
        <TabsTrigger value="orders">Orders ({cases.data?.length ?? 0})</TabsTrigger>
      </TabsList>
      <TabsContent value="workspace" className="mt-4">
        <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
          <div>
            {RoleWorkspace ? (
              <RoleWorkspace
                role={actor.role}
                roleLabel={roleLabel}
                actor={actor}
                tasks={tasks.data ?? []}
                cases={cases.data ?? []}
                selectedCaseId={activeCaseId}
                detail={detail.data}
                rules={rules.data}
                domain={domain}
                executor={executor}
                renderTaskForm={renderTaskForm}
              />
            ) : (
              <Card>
                <CardContent>
                  <p className="text-sm text-destructive-text">
                    No workspace registered for {roleLabel}.
                  </p>
                </CardContent>
              </Card>
            )}
          </div>
          <div>
            {detail.data ? (
              <CaseActions detail={detail.data} actor={actor} domain={domain} executor={executor} />
            ) : (
              <Card>
                <CardHeader>
                  <CardTitle>Order summary</CardTitle>
                </CardHeader>
                <CardContent className="text-sm text-muted-foreground">
                  {detail.loading ? 'Loading order...' : 'Select an order to view actions.'}
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </TabsContent>
      <TabsContent value="orders" className="mt-4">
        <OrdersGrid
          cases={cases.data ?? []}
          statusLabels={domain.statusLabels}
          onOpenOrder={(caseId) => {
            onSelectCase(caseId)
            onTabChange('workspace')
          }}
        />
      </TabsContent>
    </Tabs>
  )
}

function SignedInWorkspace({
  domain,
  actor,
  roles,
  onSignIn,
  onSignOut,
  dark,
  onToggleTheme,
}: {
  domain: DomainView
  actor: Actor
  roles: readonly SessionRole[]
  onSignIn(role: Role): void
  onSignOut(): void
  dark: boolean
  onToggleTheme(): void
}) {
  const { client } = useSession()
  const [selectedCaseId, setSelectedCaseId] = useState<string>()
  const [creatingOrder, setCreatingOrder] = useState(false)
  const [activeTab, setActiveTab] = useState('workspace')

  const cases = useCases(client)
  const activeCaseId = selectedCaseId ?? cases.data?.[0]?.caseId
  const detail = useCaseDetail(client, activeCaseId)
  const tasks = useRoleTasks(client, actor.role)
  const rules = useRules(client)

  const refreshAll = useCallback(
    () => Promise.all([cases.refresh(), detail.refresh(), tasks.refresh()]),
    [cases.refresh, detail.refresh, tasks.refresh],
  )
  const executor: ActionExecutor = useActionExecutor(refreshAll)

  const roleLabel = domain.roleLabels[actor.role] ?? actor.role
  const RoleWorkspace = resolveWorkspace(actor.role)

  const caseOptions = useMemo(
    () =>
      (cases.data ?? []).map((item) => ({
        value: item.caseId,
        label: `${item.caseId} — ${domain.statusLabels[item.status] ?? item.status}`,
      })),
    [cases.data, domain.statusLabels],
  )

  const renderTaskForm = useCallback(
    (props: TaskFormProps) => {
      const TaskComponent = resolveTaskForm(props.task.ruleId)
      return <TaskComponent key={props.task.humanTaskId} {...props} actor={props.actor ?? actor} />
    },
    [actor],
  )

  return (
    <div
      data-role={toKebabRole(actor.role)}
      className="min-h-screen bg-background text-foreground transition-colors duration-200"
    >
      <WorkspaceHeader
        actor={actor}
        roleLabel={roleLabel}
        roles={roles}
        caseOptions={caseOptions}
        selectedCaseId={activeCaseId}
        onSelectCase={(caseId) => {
          setSelectedCaseId(caseId)
          setCreatingOrder(false)
        }}
        onNewOrder={() => setCreatingOrder(true)}
        onSwitchRole={onSignIn}
        onSignOut={onSignOut}
        dark={dark}
        onToggleTheme={onToggleTheme}
      />
      <TaskClientProvider client={client}>
        <main className="mx-auto max-w-6xl space-y-5 px-6 py-6">
          <StatusBanner
            error={executor.lastError ?? cases.error ?? detail.error ?? tasks.error}
            success={executor.lastSuccess}
            onDismiss={executor.clearFeedback}
          />
          {creatingOrder ? (
            <OrderEntry
              executor={executor}
              onCancel={() => setCreatingOrder(false)}
              onCreated={(caseId) => {
                setSelectedCaseId(caseId)
                setCreatingOrder(false)
                setActiveTab('workspace')
              }}
            />
          ) : (
            <WorkspaceTabs
              activeTab={activeTab}
              onTabChange={setActiveTab}
              actor={actor}
              roleLabel={roleLabel}
              RoleWorkspace={RoleWorkspace}
              tasks={tasks}
              cases={cases}
              activeCaseId={activeCaseId}
              detail={detail}
              rules={rules}
              domain={domain}
              executor={executor}
              onSelectCase={setSelectedCaseId}
              renderTaskForm={renderTaskForm}
            />
          )}
        </main>
      </TaskClientProvider>
    </div>
  )
}

function ShellContent() {
  const { domain, actor, roles, loading, error, signIn, signOut } = useSession()
  const [dark, setDark] = useState(false)

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
  }, [dark])

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background p-6">
        <Card className="w-full max-w-sm">
          <CardContent className="flex items-center gap-3">
            <Icon name="refresh" className="animate-spin text-primary" />
            <span className="text-sm text-muted-foreground">Loading domain configuration...</span>
          </CardContent>
        </Card>
      </main>
    )
  }

  if (error || !domain) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background p-6">
        <Card className="w-full max-w-md border-destructive/40">
          <CardHeader>
            <CardTitle>Unable to connect</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-destructive-text">
            {error ?? 'Domain metadata is unavailable.'}
          </CardContent>
        </Card>
      </main>
    )
  }

  if (!actor) {
    return (
      <RoleSignInScreen
        domain={domain}
        roles={roles}
        onSignIn={signIn}
        dark={dark}
        onToggleTheme={() => setDark((prev) => !prev)}
      />
    )
  }

  return (
    <SignedInWorkspace
      domain={domain}
      actor={actor}
      roles={roles}
      onSignIn={signIn}
      onSignOut={signOut}
      dark={dark}
      onToggleTheme={() => setDark((prev) => !prev)}
    />
  )
}

export function Shell() {
  return (
    <SessionProvider>
      <ShellContent />
      <ToastViewport />
    </SessionProvider>
  )
}
