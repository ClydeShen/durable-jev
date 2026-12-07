import type { HumanTask } from '@durable-jev/contracts'
import { describe, expect, it } from 'vitest'
import type { CaseView } from './case-runtime.js'
import { caseStatusOf, rolesWaitedOn } from './case-status.js'

const completion = { gateRule: 'R40' }

const viewOf = (
  gate: string | undefined,
  options: { completedAt?: string; tasks?: Partial<HumanTask>[] } = {},
) =>
  ({
    record: { data: {}, completedAt: options.completedAt, updatedAt: '' },
    outcomes: [
      { ruleId: 'R01', status: 'FAIL' },
      ...(gate ? [{ ruleId: 'R40', status: gate }] : []),
    ],
    tasks: options.tasks ?? [],
  }) as unknown as CaseView

describe('caseStatusOf', () => {
  it.each([
    [undefined, 'EVALUATING'],
    ['PASS', 'READY'],
    ['WAITING_HUMAN', 'AWAITING_HUMAN'],
    ['ERROR', 'TECHNICAL_FAILURE'],
    ['FAIL', 'ON_HOLD'],
    ['UNKNOWN', 'ON_HOLD'],
    ['BLOCKED_DEPENDENCY', 'ON_HOLD'],
    ['INVALIDATED', 'ON_HOLD'],
    ['NOT_APPLICABLE', 'ON_HOLD'],
  ])('derives from gate status %s the case status %s', (gate, expected) => {
    expect(caseStatusOf(viewOf(gate), completion)).toBe(expected)
  })

  it('is COMPLETED once completed, whatever the gate says', () => {
    expect(caseStatusOf(viewOf('FAIL', { completedAt: '2026-11-01' }), completion)).toBe(
      'COMPLETED',
    )
  })

  it('reads the gate rule named by the completion', () => {
    expect(caseStatusOf(viewOf('PASS'), { gateRule: 'R01' })).toBe('ON_HOLD')
  })
})

describe('rolesWaitedOn', () => {
  it('lists each role with an open task once', () => {
    const tasks: Partial<HumanTask>[] = [
      { status: 'OPEN', requiredRole: 'approver' },
      { status: 'OPEN', requiredRole: 'approver' },
      { status: 'APPROVED', requiredRole: 'clerk' },
      { status: 'OPEN', requiredRole: 'operator' },
    ]
    expect(rolesWaitedOn(viewOf('FAIL', { tasks }))).toEqual(['approver', 'operator'])
  })
})
