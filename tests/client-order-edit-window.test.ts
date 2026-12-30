import { describe, expect, it } from 'vitest'
import { canEditClientOrder } from '@/shared/lib/canEditClientOrder'

describe('canEditClientOrder', () => {
  it('allows changes before 18:00 on the creation day', () => {
    const now = new Date(2026, 11, 30, 17, 59)
    const createdAt = new Date(2026, 11, 30, 10, 0).toISOString()

    expect(canEditClientOrder(createdAt, now)).toBe(true)
  })

  it('blocks changes at 18:00 and later', () => {
    const createdAt = new Date(2026, 11, 30, 10, 0).toISOString()

    expect(canEditClientOrder(createdAt, new Date(2026, 11, 30, 18, 0))).toBe(false)
  })

  it('blocks changes on a different day', () => {
    const createdAt = new Date(2026, 11, 29, 10, 0).toISOString()

    expect(canEditClientOrder(createdAt, new Date(2026, 11, 30, 17, 0))).toBe(false)
  })

  it('rejects invalid creation dates', () => {
    expect(canEditClientOrder('invalid', new Date(2026, 11, 30, 17, 0))).toBe(false)
  })
})
