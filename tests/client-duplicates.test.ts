import { expect, test } from 'vitest'
import { findDuplicateClient } from '@/entities/clients/findDuplicateClient'
import type { ClientKeyFields } from '@/entities/clients/clientKeys'

const client = (overrides: Partial<ClientKeyFields> = {}): ClientKeyFields => ({
  name: 'ООО «Маяк»',
  locality: 'Калуга',
  street: 'ул. Лесная',
  house: '1',
  address: 'г. Калуга, ул. Лесная, д. 1',
  phone: '79990000000',
  gps: '',
  ...overrides,
})

test('Находит дубль по наименованию клиента и нормализованному адресу', () => {
  const existing = client()
  const candidate = client({
    name: 'ооо маяк',
    street: 'улица Лесная',
    address: 'Калуга, улица Лесная, дом 1',
  })

  expect(findDuplicateClient(candidate, [existing])).toBe(existing)
})

test('Разрешает совпадающий адрес для другого наименования и новую точку по другому адресу', () => {
  const existing = client()
  const otherNameAtSameAddress = client({ name: 'ИП Иванов' })
  const sameNameAtAnotherAddress = client({ house: '2' })

  expect(findDuplicateClient(otherNameAtSameAddress, [existing])).toBeUndefined()
  expect(findDuplicateClient(sameNameAtAnotherAddress, [existing])).toBeUndefined()
})
