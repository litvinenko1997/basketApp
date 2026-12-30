import { expect, test } from 'vitest'
import { clientOrderAmount } from '@/shared/lib/clientOrderAmount'

test('суммирует заявки с округлением каждой товарной строки до копеек', () => {
  expect(
    clientOrderAmount([
      { price: 500, qty: 2 },
      { price: 250, qty: 2 },
    ]),
  ).toBe(1500)
  expect(
    clientOrderAmount([
      { price: 1.005, qty: 1 },
      { price: 1.005, qty: 1 },
    ]),
  ).toBe(2.02)
})
