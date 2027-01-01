import { describe, expect, it } from 'vitest'
import { returnEligibility } from '@/entities/orders/returnEligibility'
import { exchangeWindowOpen } from '@/entities/orders/exchangeWindow'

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

  it('keeps client exchange open through its final day and closes it afterward', () => {
    expect(exchangeWindowOpen('2026-07-01', '2026-07-06')).toBe(true)
    expect(exchangeWindowOpen('2026-07-01', '2026-07-07')).toBe(false)
    expect(exchangeWindowOpen('2026-07-01', '2026-07-06', 5)).toBe(true)
    expect(exchangeWindowOpen('2026-07-01', '2026-07-07', 5)).toBe(false)
  })
})
