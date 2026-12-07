import { describe, expect, it } from 'vitest'
import { declaredCard } from './declared-card.js'

describe('declaredCard', () => {
  it('carries only the fields the published card declares', () => {
    const declaration = {
      id: 'cargo-assurance',
      name: 'Cargo assurance',
      description: 'Checks the cargo',
      responsibilities: ['one'],
    }
    expect(declaredCard(declaration, 'http://localhost:4101')).toStrictEqual({
      name: 'Cargo assurance',
      description: 'Checks the cargo',
      url: 'http://localhost:4101',
    })
  })
})
