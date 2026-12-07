import { createHash } from 'node:crypto'
import { canonicalJson, type Shipment } from '@durable-jev/contracts'

export type CaseDocument = Shipment['documents'][number]

export function documentFingerprint(document: CaseDocument): string {
  return createHash('sha256').update(canonicalJson(document)).digest('hex')
}
