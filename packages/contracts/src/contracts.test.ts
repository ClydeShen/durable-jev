import { describe, expect, it } from 'vitest'
import { humanTaskSchema } from './human-task.js'
import { isPendingCheckStatus } from './statuses.js'

const entityVersions = { cargo: 1, route: 1, carrier: 1, quote: 1 }

const approvalTask = {
  humanTaskId: 'HT-1',
  caseId: 'LOG-001',
  ruleId: 'R13',
  scope: { kind: 'cargoItem', cargoItemId: 'ITEM-1' },
  taskType: 'APPROVAL',
  requiredRole: 'complianceReviewer',
  prerequisites: ['R10', 'R11', 'R12'],
  evidenceRequirements: [],
  target: { caseRevision: 1, entityVersions, inputFingerprint: 'fp-1' },
  status: 'OPEN',
  createdAt: '2026-11-01T08:00:00Z',
  expiresAt: '2026-11-01T20:00:00Z',
}

const decision = {
  outcome: 'APPROVED',
  decidedByRole: 'complianceReviewer',
  decidedBy: 'demo-compliance',
  decidedAt: '2026-11-01T09:00:00Z',
}

describe('humanTaskSchema', () => {
  it('requires a matching decision to be approved', () => {
    expect(humanTaskSchema.safeParse(approvalTask).success).toBe(true)
    expect(humanTaskSchema.safeParse({ ...approvalTask, status: 'APPROVED' }).success).toBe(false)
    expect(
      humanTaskSchema.safeParse({ ...approvalTask, status: 'APPROVED', decision }).success,
    ).toBe(true)
    expect(
      humanTaskSchema.safeParse({ ...approvalTask, status: 'REJECTED', decision }).success,
    ).toBe(false)
  })

  it('does not let an approval stand in for an operation', () => {
    const operation = { ...approvalTask, ruleId: 'R21', taskType: 'OPERATION' }
    expect(humanTaskSchema.safeParse({ ...operation, status: 'APPROVED', decision }).success).toBe(
      false,
    )
  })

  it('links superseded tasks to their replacement', () => {
    expect(humanTaskSchema.safeParse({ ...approvalTask, status: 'SUPERSEDED' }).success).toBe(false)
    const superseded = { ...approvalTask, status: 'SUPERSEDED', supersededBy: 'HT-2' }
    expect(humanTaskSchema.safeParse(superseded).success).toBe(true)
  })
})

describe('approval chains', () => {
  const step = {
    chainId: 'LOG-001:R34',
    mode: 'sequential',
    distinctActors: true,
    stepIndex: 1,
    stepCount: 2,
  }

  it('places an approval at a step of its chain', () => {
    expect(humanTaskSchema.safeParse({ ...approvalTask, approvalChain: step }).success).toBe(true)
    const outOfRange = { ...approvalTask, approvalChain: { ...step, stepIndex: 2 } }
    expect(humanTaskSchema.safeParse(outOfRange).success).toBe(false)
  })

  it('keeps operations out of approval chains', () => {
    const operation = { ...approvalTask, taskType: 'OPERATION', approvalChain: step }
    expect(humanTaskSchema.safeParse(operation).success).toBe(false)
  })
})

describe('isPendingCheckStatus', () => {
  it('treats waiting and unknown states as pending, never terminal', () => {
    expect(isPendingCheckStatus('UNKNOWN')).toBe(true)
    expect(isPendingCheckStatus('WAITING_HUMAN')).toBe(true)
    expect(isPendingCheckStatus('PASS')).toBe(false)
    expect(isPendingCheckStatus('NOT_APPLICABLE')).toBe(false)
  })
})
