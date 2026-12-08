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

  it('words the reported-incident message as the console always has', () => {
    expect(presentation.eventTexts?.['investigation.started']?.toast).toBe(
      'Transport agent notified; it is investigating',
    )
  })
})
