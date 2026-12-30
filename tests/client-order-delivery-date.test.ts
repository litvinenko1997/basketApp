import { expect, test } from 'vitest'
import { orderDeliveryDate } from '@/shared/lib/orderDeliveryDate'

test('назначает доставку на следующий день до 19:00 и через день с 19:00', () => {
  expect(orderDeliveryDate(new Date(2026, 11, 30, 18, 59))).toBe('2026-12-31')
  expect(orderDeliveryDate(new Date(2026, 11, 30, 19, 0))).toBe('2027-01-01')
})
