import type { ViewEntryForm, ViewEntryInput } from '@durable-jev/agent-api'
import { describe, expect, it } from 'vitest'
import { changedSections, editInput, sampleTagsOf, summaryText } from './entry-form'

const fields: ViewEntryInput[] = [
  {
    path: 'maker',
    label: 'Maker',
    type: 'choice',
    choices: [
      { value: 'm1', label: 'Maker one' },
      { value: 'm2', label: 'Maker two' },
    ],
  },
  {
    path: 'model',
    label: 'Model',
    type: 'choice',
    groupBy: 'maker',
    choices: [
      { value: 'a', label: 'A', group: 'm1' },
      { value: 'b', label: 'B', group: 'm2' },
      { value: 'c', label: 'C', group: 'm2' },
    ],
  },
  { path: 'mass', label: 'Mass', type: 'number', scale: 1000, step: 0.001 },
]

const form: ViewEntryForm = {
  sections: [
    { title: 'Basics', fields },
    { title: 'Parts', repeat: { path: 'parts', idPath: 'id', fields: [] } },
  ],
  summary: [
    { label: 'Maker', path: 'maker' },
    {
      label: 'Parts',
      path: 'parts',
      format: 'count',
      unit: 'part',
      total: { path: 'grams', scale: 1000, unit: 'kg' },
    },
    { label: 'Path', path: 'parts', format: 'route', fromPath: 'from', toPath: 'to' },
    { label: 'Price', path: 'price.cents', format: 'money', currencyPath: 'price.currency' },
  ],
  sampleTags: [
    { path: 'parts.kinds', labels: { x: 'Kind X', y: 'Kind Y' } },
    { path: 'parts', minCount: 2, unit: 'part' },
  ],
}

const entry = {
  maker: 'm1',
  model: 'a',
  mass: 5000,
  price: { cents: 185000, currency: 'USD' },
  parts: [
    { id: 'P1', grams: 1500, from: 'north', to: 'east', kinds: ['x'] },
    { id: 'P2', grams: 500, from: 'east', to: 'west', kinds: ['x', 'y'] },
  ],
}

describe('entry form', () => {
  it('stores numbers in base units, as the case data holds them', () => {
    const mass = fields[2] as ViewEntryInput
    expect(editInput(fields, entry, mass, Math.round(2.0004 * 1000)).mass).toBe(2000)
  })

  it('resets an input grouped by the edited one to the first choice of the new group', () => {
    const maker = fields[0] as ViewEntryInput
    expect(editInput(fields, entry, maker, 'm2')).toMatchObject({ maker: 'm2', model: 'b' })
  })

  it('keeps an input when its group has no choice', () => {
    const maker = fields[0] as ViewEntryInput
    expect(editInput(fields, entry, maker, 'none')).toMatchObject({ maker: 'none', model: 'a' })
  })

  it('names the sections that differ from the sample', () => {
    expect(changedSections(form, entry, entry)).toEqual([])
    expect(changedSections(form, entry, { ...entry, mass: 1 })).toEqual(['Basics'])
    expect(changedSections(form, entry, { ...entry, parts: [] })).toEqual(['Parts'])
  })

  it('summarises with choice labels, counts, totals, routes and money', () => {
    const rows = form.summary.map((row) => summaryText(form, row, entry))
    expect(rows[0]).toBe('Maker one')
    expect(rows[1]).toBe('2 parts, 2 kg in all')
    expect(rows[2]).toEqual(['north', 'east', 'west'])
    expect(rows[3]).toContain('1,850')
  })

  it('tags a sample with distinct labelled values and counts from a minimum', () => {
    expect(sampleTagsOf(form, entry)).toEqual(['Kind X', 'Kind Y', '2 parts'])
    expect(sampleTagsOf(form, { parts: [{ kinds: ['x'] }] })).toEqual(['Kind X'])
  })
})
