import { test, expect } from 'vitest'
import { Product } from '@/types/Product'
import { snapshotLine } from '@/entities/orders/snapshotLine'
import { returnLine } from '@/entities/orders/returnLine'
import { fulfilment } from '@/entities/catalog/fulfilment'
import { previousPeriod } from '@/entities/metrics/previousPeriod'
import { returnQuantitySummary } from '@/entities/returns/returnQuantitySummary'
test('Кратность, снимок цены, скидка, ограничения возврата и календарь', () => {
  const p = Product.parse({
    id: '1',
    sku: '1',
    name: 'test',
    category: 'test',
    unit: 'unit',
    price: 92,
    vat: 0,
    pack: 6,
    stock: 0,
    active: true,
    photo: '',
  })
  const line = snapshotLine(p, 6, 12.5)
  p.price = 200
  expect(line.lineTotal).toBe(483)
  expect(returnLine('o', line, 2, []).lineTotal).toBe(161)
  expect(() => returnLine('o', line, 7, [])).toThrow()
  expect(
    returnQuantitySummary([
      { qty: 1, unit: 'шт.' },
      { qty: 1, unit: 'шт.' },
      { qty: 2, unit: 'шт.' },
      { qty: 1, unit: 'кг' },
    ]),
  ).toBe('4 шт., 1 кг')
  expect(
    fulfilment(line, { ...p, stockMode: 'daily', shelfDays: 3, expires: '' }, '2028-02-27').expires,
  ).toBe('2028-03-01')
  expect(previousPeriod({ from: '2026-01-01', to: '2026-01-07', mode: '7 дней' }).from).toBe(
    '2025-12-25',
  )
})
