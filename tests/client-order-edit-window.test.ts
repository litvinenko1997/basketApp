import { describe, expect, it } from 'vitest'
import { canEditClientOrder } from '@/shared/lib/canEditClientOrder'

describe('canEditClientOrder', () => {
  it('allows changes until 18:00 on the day before delivery', () => {
    const now = new Date('2027-01-02T14:59:59Z')
    const createdAt = '2027-01-01T07:00:00Z'

    expect(canEditClientOrder(createdAt, '2027-01-03', now)).toBe(true)
  })

  it('blocks changes at 18:00 on the day before delivery', () => {
    const createdAt = '2027-01-01T07:00:00Z'

    expect(canEditClientOrder(createdAt, '2027-01-03', new Date('2027-01-02T15:00:00Z'))).toBe(false)
  })

  it('blocks changes after the request has passed its cutoff', () => {
    const createdAt = '2027-01-01T07:00:00Z'

    expect(canEditClientOrder(createdAt, '2027-01-03', new Date('2027-01-03T07:00:00Z'))).toBe(false)
  })

  it('rejects invalid creation or delivery dates', () => {
    expect(canEditClientOrder('invalid', '2027-01-03', new Date('2027-01-02T14:00:00Z'))).toBe(false)
    expect(canEditClientOrder('2027-01-01T07:00:00Z', 'invalid')).toBe(false)
  })

  it('does not allow changes before the request was created', () => {
    const createdAt = '2027-01-02T12:00:00Z'

    expect(canEditClientOrder(createdAt, '2027-01-04', new Date('2027-01-02T11:00:00Z'))).toBe(false)
  })
})
