import { createHash } from 'node:crypto'
import { canonicalJson } from '@durable-jev/domain-contract'
import type { Order } from '../order.js'

export type CaseDocument = Order['documents'][number]

export function documentFingerprint(document: CaseDocument): string {
  return createHash('sha256').update(canonicalJson(document)).digest('hex')
}
