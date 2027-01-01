import { describe, expect, it } from 'vitest'
import { DeliveryAddress } from '@/types/DeliveryAddress'

describe('delivery addresses', () => {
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
