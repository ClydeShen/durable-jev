import { Button } from '@ui-sdk/react/button'
import { useState } from 'react'
import { cn } from './lib/cn'

export function Shell() {
  const [clicks, setClicks] = useState(0)
  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col items-start gap-4 p-8">
      <h1 className="text-2xl font-semibold">Logistics</h1>
      <p className="text-muted-foreground">Domain UI shell.</p>
      <Button
        onClick={() => setClicks((count) => count + 1)}
        className={cn(
          'rounded-md bg-primary px-4 py-2 text-primary-foreground',
          'hover:opacity-90 focus-visible:outline-2 focus-visible:outline-ring',
          clicks > 0 && 'bg-secondary text-secondary-foreground',
        )}
      >
        Pressed {clicks} times
      </Button>
    </main>
  )
}
