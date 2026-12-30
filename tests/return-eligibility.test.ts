import { describe, expect, it } from 'vitest'
import { returnEligibility } from '@/entities/orders/returnEligibility'

describe('returnEligibility', () => {
  it('starts the storage period on shipment day when production date is missing', () => {
    const line = { expires: '', produced: '', shelfDays: 1 }

    expect(returnEligibility(line, '2026-12-30', '2026-12-30')).toEqual({
      eligible: false,
      availableDate: '2026-12-31',
    })
    expect(returnEligibility(line, '2026-12-30', '2026-12-31').eligible).toBe(true)
  })

  it('uses the saved expiry date in preference to a recalculated storage period', () => {
    const line = { expires: '2027-01-05', produced: '2026-12-01', shelfDays: 1 }

    expect(returnEligibility(line, '2026-12-30', '2027-01-04').eligible).toBe(false)
    expect(returnEligibility(line, '2026-12-30', '2027-01-05').eligible).toBe(true)
  })

  it('allows returns when no expiry or storage period was saved', () => {
    expect(returnEligibility({ expires: '', produced: '', shelfDays: 0 }, '2026-12-30', '2026-12-30'))
      .toEqual({ eligible: true, availableDate: undefined })
  })
})
