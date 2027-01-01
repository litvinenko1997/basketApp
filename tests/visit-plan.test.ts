import { test, expect } from 'vitest'
import { planVisits } from '@/features/orders/planVisits'
import { clientMapPoint } from '@/features/clients/clientMapPoint'

test('Первый визит ближайший, разворот участка убирает возврат через город', () => {
  const stops = [
    [1, 0],
    [2, 0],
    [1, 2],
    [5, 0],
  ].map(([x, y], i) => ({ gps: String(i), orders: [], latitude: y / 100, longitude: x / 100 }))
  expect(planVisits({ latitude: 0, longitude: 0 }, stops)).toEqual(['0', '2', '1', '3'])
  expect(planVisits(stops[3], stops)[0]).toBe('3')
  expect(planVisits(stops[0], [])).toEqual([])
})
test('Неполные координаты не прерывают расчёт', () => {
  for (const gps of ['45', '45,', '45, 181', 'abc', '91,42', ''])
    expect(clientMapPoint(gps, '')).toBeUndefined()
})
