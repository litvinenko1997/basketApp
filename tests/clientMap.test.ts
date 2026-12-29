import { test, expect } from 'vitest'
import { clientMapPoint } from '@/features/clients/clientMapPoint'

test('Client map points validate coordinates and colors match client stages', () => {
  expect(clientMapPoint('55.75, 37.61', 'Работает')?.color).toBe('#16a34a')
  expect(clientMapPoint('55.75, 37.61', 'Знакомство')?.color).toBe('#7c3aed')
  for (const stage of ['Выдан образец', 'Переговоры', 'Пауза'])
    expect(clientMapPoint('55.75, 37.61', stage)?.color).toBe('#eab308')
  expect(clientMapPoint('55.75, 37.61', 'Отказ')?.color).toBe('#dc2626')
  expect(clientMapPoint(' , 37.61', 'Работает')).toBeUndefined()
  expect(clientMapPoint('91, 37.61', 'Работает')).toBeUndefined()
  expect(clientMapPoint('', 'Работает')).toBeUndefined()
})
