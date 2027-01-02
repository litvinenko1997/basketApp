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
import { orderByHours } from '@/features/orders/orderByHours'
test('График переносит закрытые точки и сохраняет ручной старт', () => {
  const stops = ['Ежедневно 12:00–22:00', 'Пн–Пт 09–18', 'Ежедневно 08–20', 'Ежедневно 08:00–10:15'].map(
    (hours, i) => ({
      latitude: 45,
      longitude: 42 + i,
      gps: String(i),
      orders: [{ id: String(i), name: 'Точка', number: '1', address: '', hours }],
    }),
  )
  const keys = stops.map((s) => s.gps)
  const now = new Date(2027, 0, 2, 10)
  expect(orderByHours(keys, stops, '2027-01-02', false, now)).toEqual(['3', '2', '0', '1'])
  expect(orderByHours(keys, stops, '2027-01-02', true, now)[0]).toBe('0')
})
