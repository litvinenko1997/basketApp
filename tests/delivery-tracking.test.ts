import { describe, expect, it } from 'vitest'
import { deliveryGpsPoint } from '@/shared/lib/deliveryGpsPoint'
import { deliveryDistanceKm } from '@/shared/lib/deliveryDistance'
import { DeliveryAddress } from '@/types/DeliveryAddress'

describe('delivery tracking', () => {
  it('parses courier and destination coordinates', () => {
    expect(deliveryGpsPoint('53.195900, 50.100200')).toEqual([53.1959, 50.1002])
    expect(deliveryGpsPoint('неизвестно')).toBeUndefined()
  })

  it('calculates non-negative distance between coordinates', () => {
    const distance = deliveryDistanceKm([53.1959, 50.1002], [53.2000, 50.1100])
    expect(distance).toBeGreaterThan(0)
    expect(distance).toBeLessThan(2)
  })

  it('validates an additional delivery address', () => {
    expect(
      DeliveryAddress.parse({
        id: 'address-1',
        label: 'Склад',
        address: 'г. Самара, ул. Ленина, д. 1',
        gps: '53.195900, 50.100200',
      }).address,
    ).toContain('Самара')
  })
})
