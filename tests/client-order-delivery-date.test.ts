import { expect, test } from 'vitest'
import { orderDeliveryDate } from '@/shared/lib/orderDeliveryDate'

test('назначает доставку на следующий день до 18:00 и через день с 18:00', () => {
  expect(orderDeliveryDate(new Date('2026-12-30T14:59:59Z'))).toBe('2026-12-31')
  expect(orderDeliveryDate(new Date('2026-12-30T15:00:00Z'))).toBe('2027-01-01')
})

test('переносит заявку на ближайший день из графика доставки', () => {
  const sixDays = [1, 2, 3, 4, 5, 6]
  const fiveDays = [1, 2, 3, 4, 5]
  const everyDay = [0, 1, 2, 3, 4, 5, 6]

  expect(orderDeliveryDate(new Date('2027-01-08T14:00:00Z'), sixDays)).toBe('2027-01-09')
  expect(orderDeliveryDate(new Date('2027-01-08T14:00:00Z'), fiveDays)).toBe('2027-01-11')
  expect(orderDeliveryDate(new Date('2027-01-09T14:00:00Z'), everyDay)).toBe('2027-01-10')
})
