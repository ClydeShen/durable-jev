import { useState } from 'react'
import { PolicyDialog } from './PolicyDialog'

interface Props {
  onReset(): void
}

export function TopBar({ onReset }: Props) {
  const [policyOpen, setPolicyOpen] = useState(false)
  return (
    <header className="top-bar">
      <h1>Durable Jev Agent demo</h1>
      <button type="button" className="secondary" onClick={() => setPolicyOpen(true)}>
        Policy
      </button>
      <button type="button" className="secondary" onClick={onReset}>
        Reset demo
      </button>
      {policyOpen && <PolicyDialog onClose={() => setPolicyOpen(false)} />}
    </header>
  )
}
