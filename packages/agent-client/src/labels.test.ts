import type { DomainView } from '@durable-jev/agent-api'
import { describe, expect, it } from 'vitest'
import {
  countOf,
  defaultRefusalMessages,
  evidenceLabelOf,
  moneyOf,
  mostSevere,
  refusalTextOf,
  rolesOf,
  toastOf,
} from './labels.js'

const view = {
  roleLabels: { planner: 'Planner', reviewer: 'Reviewer', dispatcher: 'Dispatcher' },
  eventTexts: {
    'investigation.started': { short: 's', toast: 'Planner agent notified' },
  },
} as unknown as Pick<DomainView, 'roleLabels' | 'eventTexts'>

describe('shared labels', () => {
  it('lists roles in declaration order', () => {
    expect(rolesOf(view)).toEqual(['planner', 'reviewer', 'dispatcher'])
  })

  it('picks the most severe status', () => {
    expect(mostSevere(['PASS', 'WAITING_HUMAN', 'BLOCKED_DEPENDENCY'])).toBe('WAITING_HUMAN')
    expect(mostSevere([])).toBeUndefined()
  })

  it('formats counts and currency amounts', () => {
    expect(countOf(1, 'item')).toBe('1 item')
    expect(countOf(2, 'item')).toBe('2 items')
    expect(moneyOf(185000, 'USD')).toContain('1,850')
  })

  it('resolves evidence labels, toasts, and refusal texts', () => {
    expect(evidenceLabelOf({ photoRef: 'Photo reference' }, 'photoRef')).toBe('Photo reference')
    expect(evidenceLabelOf({}, 'unknownField')).toBe('unknownField')
    expect(toastOf(view.eventTexts, 'investigation.started', 'fallback')).toBe(
      'Planner agent notified',
    )
    expect(toastOf(view.eventTexts, 'other', 'fallback')).toBe('fallback')
    expect(refusalTextOf('UNAUTHORIZED', { UNAUTHORIZED: 'Custom' })).toBe('Custom')
    expect(refusalTextOf('UNAUTHORIZED')).toBe(defaultRefusalMessages.UNAUTHORIZED)
    expect(refusalTextOf('UNKNOWN')).toBeUndefined()
  })
})
