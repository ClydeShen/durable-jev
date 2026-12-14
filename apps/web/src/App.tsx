import type { DomainView } from '@durable-jev/agent-api'
import { useEffect, useState } from 'react'
import { api } from './api'
import { useStoredState } from './browser-storage'
import { CaseTop } from './components/CaseTop'
import { CaseViews } from './components/CaseViews'
import { ConsoleLinks } from './components/chips'
import { Sidebar } from './components/Sidebar'
import { TaskPanel } from './components/TaskPanel'
import { TopBar } from './components/TopBar'
import { DomainContext } from './domain-context'
import { loadDomainWords } from './labels'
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
  const selection = useCaseSelection()
  const { showFirst } = selection
  const [message, setMessage] = useState<string>()
  const [openAgent, setOpenAgent] = useState<string>()
  const [ruleRequest, setRuleRequest] = useState<{ ruleIds: string[] }>()
  const [speed, setSpeed] = useStoredState<PlaybackSpeed>('playback-speed', 'realtime')

  const { rules, cases, agents, agentNames, detail, tasks, refreshAll } = useConsoleData(
    selection.caseId,
  )

  useEffect(() => {
    if (!selection.caseId && cases.data?.[0]) showFirst(cases.data[0].caseId)
  }, [cases.data, selection.caseId, showFirst])

  const caseId = detail.data?.caseId
  const actions = useActions(setMessage, refreshAll)

  const showRule = (inCase: string, ruleId: string) => {
    setOpenAgent(undefined)
    selection.show(inCase)
    setRuleRequest({ ruleIds: [ruleId] })
  }

  return (
    <ConsoleLinks.Provider value={{ openAgent: setOpenAgent }}>
      <div className="app">
        <TopBar onReset={actions.reset} />
        <Sidebar
          speed={speed}
          onSpeed={setSpeed}
          cases={cases.data ?? []}
          selectedCase={selection.caseId}
          onSelectCase={selection.show}
          agents={agents.data ?? []}
          onOpenAgent={setOpenAgent}
          onControl={actions.controlService}
        />
        <main>
          {detail.data && caseId && (
            <>
              <CaseTop
                detail={detail.data}
                rules={rules}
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
        />
      </div>
    </ConsoleLinks.Provider>
  )
}
