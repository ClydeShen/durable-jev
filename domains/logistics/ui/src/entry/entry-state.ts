import type { CaseSummary, EntryForm } from '@durable-jev/agent-api'
import type { ActionExecutor, ActionResult, AgentClient } from '../contracts'

export type EntrySample = EntryForm['samples'][number]

export interface OrderDraft {
  readonly sample: EntrySample
  readonly entry: object
}

export function createOrderDraft(sample: EntrySample | undefined): OrderDraft | undefined {
  return sample ? { sample, entry: sample.entry } : undefined
}

export function restoreOrderDraft(draft: OrderDraft): OrderDraft {
  return { sample: draft.sample, entry: draft.sample.entry }
}

export function updateOrderDraft(draft: OrderDraft, entry: object): OrderDraft {
  return { sample: draft.sample, entry }
}

export async function submitOrderDraft(input: {
  client: Pick<AgentClient, 'submitEntry'>
  executor: ActionExecutor
  draft: OrderDraft
  singularName: string
  onCreated(caseId: string): void
}): Promise<ActionResult<CaseSummary>> {
  const result = await input.executor.run(
    () => input.client.submitEntry(input.draft.sample.sampleId, input.draft.entry),
    `Submitted ${input.singularName}`,
  )
  if (result.ok) {
    input.onCreated(result.data.caseId)
  }
  return result
}
