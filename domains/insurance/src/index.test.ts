import { fileURLToPath } from 'node:url'
import { toolContracts, validateDomain } from '@durable-jev/domain-contract'
import { describe, expect, it } from 'vitest'
import insuranceDomain from './index.js'

describe('insurance domain', () => {
  it('validates against the domain contract', () => {
    const domainDirectory = fileURLToPath(new URL('..', import.meta.url))
    const result = validateDomain(insuranceDomain, { domainDirectory })
    expect(result).toEqual({ valid: true, issues: [] })
  })

  it('publishes deterministic tool contracts', () => {
    const contracts = toolContracts(insuranceDomain.tools)
    expect(contracts.map((tool) => tool.name)).toEqual([
      'draft-settlement-note',
      'read-claim-evidence',
    ])
  })
})
