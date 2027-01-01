import { expect, test } from 'vitest'
import { orderDeliveryDate } from '@/shared/lib/orderDeliveryDate'

test('назначает доставку на следующий день до 18:00 и через день с 18:00', () => {
  expect(orderDeliveryDate(new Date('2026-12-30T14:59:59Z'))).toBe('2026-12-31')
  expect(orderDeliveryDate(new Date('2026-12-30T15:00:00Z'))).toBe('2027-01-01')
})
