import 'fake-indexeddb/auto'
import { afterEach, expect, test, vi } from 'vitest'
import { generateClientCredentials } from '@/features/clients/generateClientCredentials'
import { syncClientCredentials } from '@/features/clients/syncClientCredentials'
import { removeClientCredentials } from '@/features/clients/removeClientCredentials'
import { db } from '@/shared/db/db'
import { Client } from '@/types/Client'
import { ClientAccount, UserAccount, adminLogin } from '@/types/UserAccount'

let users: UserAccount[] = []
let deletedAccounts: { clientId: string; preserveData?: boolean }[] = []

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
  users = []
  deletedAccounts = []
  vi.unstubAllGlobals()
})

test('создаёт учётные записи и отзывает доступ, сохраняя клиентские данные', async () => {
  users = [{ login: adminLogin, role: 'admin' }]
  vi.stubGlobal('fetch', async (_input: RequestInfo | URL, init?: RequestInit) => {
    if (init?.method === 'GET') return Response.json({ users })
    if (init?.method === 'PUT') {
      const account = ClientAccount.parse(JSON.parse(String(init.body)))
      users = [
        ...users.filter((user) => user.role !== 'user' || user.clientId !== account.clientId),
        account,
      ]
      return Response.json(account)
    }
    if (init?.method === 'DELETE') {
      const body = JSON.parse(String(init.body)) as {
        clientId: string
        preserveData?: boolean
      }
      deletedAccounts.push(body)
      users = users.filter((user) => user.role !== 'user' || user.clientId !== body.clientId)
      return Response.json({ database: null })
    }
    throw Error('Неожиданный запрос к тестовой базе')
  })
  await db.clients.bulkPut([client('first'), client('second')])

  await Promise.all([generateClientCredentials('first'), generateClientCredentials('second')])

  const [first, second] = await db.clients.bulkGet(['first', 'second'])
  expect(first?.portalLogin).toMatch(/^[a-z]+\d{2,3}$/)
  expect(second?.portalLogin).toMatch(/^[a-z]+\d{2,3}$/)
  expect(first?.portalLogin).not.toBe(second?.portalLogin)
  expect(first?.portalPassword).toMatch(/^\d{8,12}$/)
  expect(second?.portalPassword).toMatch(/^\d{8,12}$/)
  expect(users.filter((user) => user.role === 'user')).toHaveLength(2)
  expect(users.every((user) => user.role !== 'user' || /^\d{8,12}$/.test(user.password))).toBe(true)
  expect(users.filter((user) => user.role === 'user').every((user) => !!user.sessionId)).toBe(true)

  await removeClientCredentials('first')
  expect(deletedAccounts).toEqual([{ clientId: 'first', preserveData: true }])
  expect(users.filter((user) => user.role === 'user').map((user) => user.clientId)).toEqual(['second'])
  expect((await db.clients.get('first'))?.portalLogin).toBeUndefined()
})

test('синхронизирует показанные в карточке клиента данные доступа с JSON-базой', async () => {
  users = [{ login: adminLogin, role: 'admin' }]
  vi.stubGlobal('fetch', async (_input: RequestInfo | URL, init?: RequestInit) => {
    if (init?.method === 'GET') return Response.json({ users })
    if (init?.method === 'PUT') {
      const account = ClientAccount.parse(JSON.parse(String(init.body)))
      users = [
        ...users.filter((user) => user.role !== 'user' || user.clientId !== account.clientId),
        account,
      ]
      return Response.json(account)
    }
    throw Error('Неожиданный запрос к тестовой базе')
  })
  await db.clients.put(
    Client.parse({
      ...client('client-1'),
      portalLogin: 'testclient123',
      portalPassword: '12345678',
      portalCreatedAt: '2026-12-31T00:00:00.000Z',
    }),
  )

  await syncClientCredentials('client-1')

  expect(users).toContainEqual(
    expect.objectContaining({
      clientId: 'client-1',
      login: 'testclient123',
      password: '12345678',
      role: 'user',
      createdAt: '2026-12-31T00:00:00.000Z',
    }),
  )
})
