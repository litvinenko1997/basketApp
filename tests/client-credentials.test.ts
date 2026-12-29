import 'fake-indexeddb/auto'
import { afterEach, expect, test } from 'vitest'
import { generateClientCredentials } from '@/features/clients/generateClientCredentials'
import { db } from '@/shared/db/db'
import { Client } from '@/types/Client'

const client = (id: string) =>
  Client.parse({
    id,
    name: id,
    localityType: 'Город',
    locality: 'Калуга',
    street: 'Лесная',
    house: '1',
    address: 'Калуга, ул. Лесная, д. 1',
    contact: 'Иван',
    phone: '79990000000',
    outlet: 'Магазин',
    kind: 'Кафе',
    district: '',
    days: 0,
    schedule: 'По договорённости',
    gps: '',
    photo: '',
    inn: '',
    notes: '',
    created: '2026-01-01',
  })

afterEach(async () => {
  await db.clients.clear()
})

test('создаёт читаемые уникальные логины и цифровые пароли длиной 8–12 знаков', async () => {
  await db.clients.bulkPut([client('first'), client('second')])

  await Promise.all([generateClientCredentials('first'), generateClientCredentials('second')])

  const [first, second] = await db.clients.bulkGet(['first', 'second'])
  expect(first?.portalLogin).toMatch(/^[a-z]+\d{2,3}$/)
  expect(second?.portalLogin).toMatch(/^[a-z]+\d{2,3}$/)
  expect(first?.portalLogin).not.toBe(second?.portalLogin)
  expect(first?.portalPassword).toMatch(/^\d{8,12}$/)
  expect(second?.portalPassword).toMatch(/^\d{8,12}$/)
})
