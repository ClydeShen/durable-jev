import { useState } from 'react'
import { Button } from '../components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card'
import { Icon } from '../components/ui/icon'
import { Input, Label, Textarea } from '../components/ui/input'
import { InfoTooltip } from '../components/ui/tooltip'
import type { EntrySlotProps } from '../contracts'

export function OrderEntry({ onCreated, onCancel, executor }: EntrySlotProps) {
  const [reference, setReference] = useState('')
  const [notes, setNotes] = useState('')

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <Icon name="package" className="text-primary" />
          <CardTitle>New order</CardTitle>
          <InfoTooltip label="Order entry" description="Structured order submission slot." />
        </div>
        <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
          Cancel
        </Button>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="entry-reference">Reference</Label>
          <Input
            id="entry-reference"
            value={reference}
            onValueChange={setReference}
            placeholder="Order reference"
            disabled={executor.pending}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="entry-notes">Notes</Label>
          <Textarea
            id="entry-notes"
            value={notes}
            onValueChange={setNotes}
            placeholder="Cargo notes"
            disabled={executor.pending}
          />
        </div>
        <div className="flex items-center justify-end gap-2">
          <Button type="button" variant="outline" onClick={onCancel}>
            Back
          </Button>
          <Button
            type="button"
            disabled
            onClick={() => {
              if (reference) onCreated(reference)
            }}
          >
            Submit order
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
