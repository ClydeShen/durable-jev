import type { DomainView, Role } from '@durable-jev/agent-api'
import { useEffect, useState } from 'react'
import { type Actor, api } from './api'
import { useStoredState } from './browser-storage'
import { CaseTop } from './components/CaseTop'
import { CaseViews } from './components/CaseViews'
import { ConsoleLinks } from './components/chips'
import { NewCase } from './components/NewCase'
import { RoleBar } from './components/RoleBar'
import { Sidebar } from './components/Sidebar'
import { TaskPanel } from './components/TaskPanel'
import { DomainContext } from './domain-context'
import { demoOperator, domainWords, hueOf, loadDomainWords } from './labels'
import type { PlaybackSpeed } from './playback'
import { useActions } from './use-actions'
import { useCaseSelection } from './use-case-selection'
import { useConsoleData } from './use-console-data'

export function App() {
  const [domain, setDomain] = useState<DomainView>()
  useEffect(() => {
    void api.domain().then((loaded) => {
      loadDomainWords(loaded)
      setDomain(loaded)
    })
  }, [])
  if (!domain) return null
  return (
    <DomainContext.Provider value={domain}>
      <Console />
    </DomainContext.Provider>
  )
}

function Console() {
  const [actor, setActor] = useState<Actor>({
    id: demoOperator(domainWords.operators.initialRole) ?? '',
    role: domainWords.operators.initialRole,
  })
  const selection = useCaseSelection()
  const { showFirst } = selection
  const [message, setMessage] = useState<string>()
  const [openAgent, setOpenAgent] = useState<string>()
  // A new object per click, so asking for the same rule again still moves the view.
  const [ruleRequest, setRuleRequest] = useState<{ ruleIds: string[] }>()
  const [speed, setSpeed] = useStoredState<PlaybackSpeed>('playback-speed', 'realtime')

  const { rules, cases, agents, agentNames, detail, tasks, refreshAll } = useConsoleData(
    selection.caseId,
    actor.role,
  )

  useEffect(() => {
    if (!selection.caseId && cases.data?.[0]) showFirst(cases.data[0].caseId)
  }, [cases.data, selection.caseId, showFirst])

  const caseId = detail.data?.caseId
  const actions = useActions(actor, setMessage, refreshAll)

  const showRule = (inCase: string, ruleId: string) => {
    setOpenAgent(undefined)
    selection.show(inCase)
    setRuleRequest({ ruleIds: [ruleId] })
  }
  const links = {
    currentRole: actor.role,
    switchRole: (role: Role) => {
      const id = demoOperator(role)
      if (id) setActor({ role, id })
    },
    openAgent: setOpenAgent,
  }

  return (
    <ConsoleLinks.Provider value={links}>
      <div className="app" data-hue={hueOf(actor.role)}>
        <RoleBar actor={actor} onChange={setActor} onReset={actions.reset} />
        <Sidebar
          speed={speed}
          onSpeed={setSpeed}
          cases={cases.data ?? []}
          selectedCase={selection.caseId}
          onSelectCase={selection.show}
          onNewCase={selection.openEntryForm}
          agents={agents.data ?? []}
          canControl={domainWords.serviceControlRoles.includes(actor.role)}
          onOpenAgent={setOpenAgent}
          onControl={actions.controlService}
        />
        <main>
          {selection.ordering && (
            <NewCase
              onSubmit={(sampleId, entry) =>
                actions.submitEntry(sampleId, entry, selection.showSubmitted)
              }
              onCancel={selection.closeEntryForm}
            />
          )}
          {!selection.ordering && detail.data && caseId && (
            <>
              <CaseTop
                detail={detail.data}
                actor={actor}
                rules={rules}
                actions={actions}
                onShowRule={(ruleId) => showRule(caseId, ruleId)}
                onReset={() => actions.resetCase(caseId, selection.showSubmitted)}
              />
              <CaseViews
                caseId={detail.data.caseId}
                outcomes={detail.data.outcomes}
                openTasks={detail.data.tasks.filter((task) => task.status === 'OPEN')}
                agents={agents.data ?? []}
                agentNames={agentNames}
                rules={rules}
                openAgent={openAgent}
                onOpenAgent={setOpenAgent}
                speed={speed}
                replayRun={selection.replayRunOf(caseId)}
                ruleRequest={ruleRequest}
              />
            </>
          )}
        </main>
        <TaskPanel
          tasks={tasks.data ?? []}
          rules={rules}
          caseId={caseId}
          message={message}
          onSelectCase={selection.show}
          onShowRule={showRule}
          onDecide={actions.decide}
        />
      </div>
    </ConsoleLinks.Provider>
  )
}
