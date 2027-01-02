import { DatabaseSync } from 'node:sqlite'
import { expect, test, vi, afterEach } from 'vitest'
import { Push } from '../worker/push'
import { contactTime } from '@/entities/clients/contactTime'
afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})
test('часы точки и выходные', () => {
  expect(contactTime({ hours: 'Ежедневно 11:00–00:00' }, '2027-01-01')).toBe('11:00')
  expect(contactTime({ hours: 'Пн–Пт 09–18' }, '2027-01-02')).toBe('')
  expect(contactTime({ hours: 'Пн–Пт 09–18' }, '2027-01-01', '19:30')).toBe('17:59')
  expect(contactTime({ hours: 'По запросу' }, '2027-01-01', '16:37')).toBe('16:37')
})
test('шифрование push, выбор получателей, напоминания, отмена и повторная отправка', async () => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2027-01-01T13:40:00Z'))
  const db = new DatabaseSync(':memory:')
  let alarm = 0
  const push = new Push(
    {
      sql: {
        databaseSize: 0,
        exec(q, ...args) {
          return db.prepare(q).all(...args) as Record<string, string>[]
        },
      },
      transactionSync(run) {
        run()
      },
      async setAlarm(t) {
        alarm = t
      },
    },
    'a'.repeat(64),
    'https://test.example',
  )
  const keys = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, [
    'deriveBits',
  ])
  const p256dh = Buffer.from(await crypto.subtle.exportKey('raw', keys.publicKey)).toString('base64url')
  const auth = Buffer.from(crypto.getRandomValues(new Uint8Array(16))).toString('base64url')
  const base = 'https://fcm.googleapis.com/fcm/send/'
  const sent: string[] = []
  let retry = false
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    if (
      !new Headers(init.headers).get('authorization')?.startsWith('vapid ') ||
      !(init.body instanceof Uint8Array)
    )
      throw Error()
    if (retry) {
      retry = false
      return new Response(null, { status: 503 })
    }
    sent.push(url.slice(base.length))
    return new Response(null, { status: 201 })
  })
  const publicKey = (await (await push.register('GET', 'admin', {})).json()).publicKey
  expect(publicKey).toHaveLength(87)
  for (const who of ['admin', 'user:a', 'user:b']) {
    expect(
      (
        await push.register('POST', who, {
          subscription: { endpoint: base + who, keys: { auth, p256dh }, expirationTime: null },
        })
      ).status,
    ).toBe(200)
  }
  expect(
    (
      await push.register('POST', 'user:a', {
        subscription: { endpoint: 'https://example.com/', keys: { auth, p256dh } },
      })
    ).status,
  ).toBe(400)
  await push.register('PUT', 'admin', {
    clients: [
      {
        id: 'a',
        name: 'Точка',
        created: '2026-01-01',
        schedule: 'Ежедневно',
        stage: 'Работает',
        visitTime: '16:50',
      },
    ],
    orders: [],
  })
  expect(new Date(alarm).toISOString()).toBe('2027-01-01T13:50:00.000Z')
  const tick = () => push.alarm(async () => new Map([['a', new Set(['2027-01-02'])]]))
  vi.setSystemTime(alarm)
  await tick()
  expect(sent.splice(0)).toEqual(['admin'])
  vi.setSystemTime(alarm)
  await tick()
  expect(sent.splice(0)).toEqual(['user:b'])
  await tick()
  expect(sent).toHaveLength(0)
  await push.changed('/api/client-orders', 'POST', { clientId: 'a' }, '', '', {
    account: { clientId: 'a', client: { name: 'Пекарня' }, orders: [] },
    request: { id: 'abcdef-123', deliveryDate: '2027-01-03', items: [{}] },
  })
  const queued = () =>
    db
      .prepare('SELECT body FROM jobs ORDER BY id')
      .all()
      .map((row) => row.body)
  expect(queued()).toEqual([
    'Новая заявка № З-ABCDEF\nПекарня\nДоставка 03.01.2027 · Позиций · 1',
    'Заявка отправлена № З-ABCDEF\nДоставка 03.01.2027 · Позиций · 1',
  ])
  await tick()
  expect(sent.splice(0).sort()).toEqual(['admin', 'user:a'])
  const old = { orders: [{ id: '1', number: 'З-124', date: '2027-01-02', status: 'Черновик' }] }
  await push.changed(
    '/api/client-data',
    'PUT',
    { clientId: 'a' },
    JSON.stringify(old),
    JSON.stringify({ orders: [{ ...old.orders[0], status: 'Подтверждён' }] }),
  )
  expect(queued()[0]).toContain('Заказ № З-124 · Подтверждён')
  await tick()
  expect(sent.splice(0).sort()).toEqual(['admin', 'user:a'])
  await push.changed(
    '/api/client-returns',
    'PATCH',
    { clientId: 'b', reason: 'Истёк срок возврата' },
    '',
    '',
  )
  expect(queued()[0]).toContain('Возврат отклонён\nПричина отказа · Истёк срок возврата')
  retry = true
  await tick()
  expect(sent.length).toBe(1)
  vi.setSystemTime(alarm)
  await tick()
  expect(sent.splice(0).sort()).toEqual(['admin', 'user:b'])
  push.revoke('user:a')
  await push.changed('/api/client-orders', 'PUT', { clientId: 'a' }, '', '')
  await tick()
  expect(sent).toEqual(['admin'])
  db.close()
})
