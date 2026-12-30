import { describe, expect, it } from 'vitest'
import { clientOrderDisplayStatus } from '@/shared/lib/clientOrderDisplayStatus'

describe('clientOrderDisplayStatus', () => {
  it('shows confirmed orders as delivering on their delivery date', () => {
    expect(clientOrderDisplayStatus('Подтверждён', '2026-12-30', '2026-12-30')).toBe(
      'Доставляется',
    )
  })

  it('keeps confirmed orders as confirmed before the delivery date', () => {
    expect(clientOrderDisplayStatus('Подтверждён', '2026-12-31', '2026-12-30')).toBe(
      'Подтверждена',
    )
  })

  it('keeps other order states unchanged except for client-facing labels', () => {
    expect(clientOrderDisplayStatus('Черновик', '2026-12-30', '2026-12-30')).toBe(
      'Ожидает подтверждения',
    )
    expect(clientOrderDisplayStatus('Отменён', '2026-12-30', '2026-12-30')).toBe('Отменена')
    expect(clientOrderDisplayStatus('Отгружен', '2026-12-30', '2026-12-30')).toBe('Отгружен')
  })
})
