import { nvidiaProvider } from '@earendil-works/pi-ai/providers/nvidia'
import type { InvestigatorModel } from './investigator.js'

/** The live investigator model; `INVESTIGATOR_MODEL` picks the model id. */
export function liveInvestigatorModel(env: NodeJS.ProcessEnv = process.env): InvestigatorModel {
  return {
    kind: 'live',
    provider: nvidiaProvider(),
    modelId: env.INVESTIGATOR_MODEL ?? 'nvidia/nemotron-3.5-lightning-30b-a3b',
  }
}
