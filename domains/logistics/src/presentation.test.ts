import { describe, expect, it } from 'vitest'
import logistics from './index.js'

const { presentation } = logistics

describe('the logistics console declaration', () => {
  it('declares the roles in the order the console menu and role colours follow', () => {
    expect(Object.keys(presentation.roleLabels)).toEqual([
      'transportPlanner',
      'complianceReviewer',
      'qualityReviewer',
      'commercialManager',
      'warehouseOperator',
      'dispatcher',
      'technicalEvaluator',
    ])
  })

  it('declares the customer fields in reading order, with the delivery restrictions as a note', () => {
    const fields = presentation.entryForm?.sections[0]?.fields ?? []
    expect(fields.map((field) => field.label)).toEqual([
      'Customer',
      'Destination country',
      'Handover',
      'Quote',
      'Deliver from (UTC)',
      'Deliver by (UTC)',
    ])
    expect(fields[0]).toMatchObject({
      type: 'choice',
      noteLabel: "Customer's delivery restrictions",
    })
  })

  it('lists the current place first in the leg From and To selects', () => {
    const legFields = presentation.entryForm?.sections[2]?.repeat?.fields ?? []
    const places = legFields.filter((field) => ['From', 'To'].includes(field.label))
    expect(places).toHaveLength(2)
    for (const field of places) expect(field).toMatchObject({ type: 'choice', currentFirst: true })
  })

  it('words the reported-incident message as the console always has', () => {
    expect(presentation.eventTexts?.['investigation.started']?.toast).toBe(
      'Transport agent notified; it is investigating',
    )
  })
})
