import type { DomainView } from '@durable-jev/agent-api'
import { rolesOf } from '@durable-jev/agent-client'
import { describe, expect, it } from 'vitest'
import { hueOf, loadDomainWords, toastOf } from './labels'

const view = {
  caseName: { singular: 'order', plural: 'orders' },
  roleLabels: { planner: 'Planner', reviewer: 'Reviewer', dispatcher: 'Dispatcher' },
  scopes: {},
  changeLabels: {},
  refusalTexts: {},
  eventTexts: {},
  checkNotes: {},
  operators: { byRole: {}, initialRole: 'planner' },
  fieldLabels: {},
  evidenceLabels: {},
} as unknown as DomainView

describe('the domain roles', () => {
  it('are listed from the view they are given, in the order declared', () => {
    expect(rolesOf(view)).toEqual(['planner', 'reviewer', 'dispatcher'])
  })

  it('colour by place among the declared roles once the domain is loaded', () => {
    loadDomainWords(view)
    expect(['planner', 'reviewer', 'dispatcher'].map(hueOf)).toEqual([0, 1, 2])
  })
})

describe('toasts', () => {
  it('come from the domain, with the console wording as fallback', () => {
    loadDomainWords({
      ...view,
      eventTexts: { 'investigation.started': { short: 's', toast: 'Planner agent notified' } },
    })
    expect(toastOf('investigation.started', 'fallback')).toBe('Planner agent notified')
    expect(toastOf('investigation.rejected', 'fallback')).toBe('fallback')
  })
})

const sources = import.meta.glob<string>('./**/*.{ts,tsx}', {
  query: '?raw',
  import: 'default',
  eager: true,
})

const styles = import.meta.glob<string>('./styles.css', {
  query: '?raw',
  import: 'default',
  eager: true,
})

describe('the console sources', () => {
  it('name no agent of any domain', () => {
    const named = Object.entries({ ...sources, ...styles })
      .filter(([file]) => !file.includes('.test.'))
      .filter(([, text]) => /order-coordination|data-agent="/.test(text))
      .map(([file]) => file)
    expect(named).toEqual([])
  })

  it('read domain words when rendering, never when the module loads', () => {
    const atLoad = Object.entries(sources)
      .filter(([file]) => file !== './labels.ts' && !file.includes('.test.'))
      .flatMap(([file, text]) =>
        text
          .split('\n')
          .filter(
            (line) =>
              /^(export )?(const|let) .*\b(roleLabels|domainWords)\b/.test(line) &&
              !line.includes('=>'),
          )
          .map((line) => `${file}: ${line}`),
      )
    expect(atLoad).toEqual([])
  })
})
