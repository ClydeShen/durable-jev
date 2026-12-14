import { useRef, useState } from 'react'

export function useCaseSelection() {
  const [caseId, setCaseId] = useState<string>()
  const [fresh, setFresh] = useState<{ caseId: string; run: number }>()
  const runs = useRef(0)
  const show = (id: string) => {
    setFresh(undefined)
    setCaseId(id)
  }
  return {
    caseId,
    replayRunOf: (id: string) => (fresh?.caseId === id ? `${id}#${fresh.run}` : undefined),
    show,
    showFirst: setCaseId,
    showSubmitted: (id: string) => {
      show(id)
      runs.current += 1
      setFresh({ caseId: id, run: runs.current })
    },
  }
}
