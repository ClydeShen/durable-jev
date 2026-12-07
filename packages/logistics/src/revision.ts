import { applyRevision as applyCaseRevision } from '@durable-jev/agent-core'
import { type Shipment, shipmentSchema } from '@durable-jev/contracts'

export function applyRevision(shipment: Shipment, patch: Record<string, unknown>): Shipment {
  return applyCaseRevision(shipment, patch, (input) => shipmentSchema.parse(input))
}
