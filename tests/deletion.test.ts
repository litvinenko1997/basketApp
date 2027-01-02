import { collections } from '@/entities/metrics/collections'
import { moscowDay } from '@/shared/lib/moscowDay'
import { matches } from '@/shared/lib/matches'
import { orderAmount } from '@/entities/orders/orderAmount'
import 'fake-indexeddb/auto'
import { statement } from '@/entities/metrics/statement'
import { reconcileStages } from '@/entities/clients/reconcileStages'
import { metrics } from '@/entities/metrics/metrics'
import { expect, vi, test } from 'vitest'
import { pruneBackup } from '@/features/removal/pruneBackup'
import { uploadBackup } from '@/features/sync/uploadBackup'
import { readSnapshot } from '@/features/sync/readSnapshot'
import { getDevice } from '@/shared/db/getDevice'
import { updateDevice } from '@/shared/db/updateDevice'
import { db } from '@/shared/db/db'
import { validateBackup } from '@/features/sync/validateBackup'
import { defaultDevice } from '@/shared/db/defaultDevice'
import { profile } from '@/shared/db/profile'
import { documentMeta } from '@/features/pdf/documentMeta'
import { visitQueue } from '@/entities/clients/visitQueue'
import { deliveryDates } from '@/features/orders/deliveryDates'
import { Client } from '@/types/Client'
import { Order } from '@/types/Order'
import { Product } from '@/types/Product'
import { ReturnRecord } from '@/types/ReturnRecord'
const client = Client.parse({
  id: 'c',
  name: 'Клиент',
  created: '2026-07-01',
  phone: '123456789',
  contact: 'Вика',
  inn: '',
  address: 'Город',
  outlet: 'Лавка',
  kind: 'Магазин',
  localityType: 'Город',
  locality: 'Город',
  street: 'Улица',
  house: '1',
  district: '',
  days: 0,
  schedule: 'Через день',
  gps: '',
  photo: '',
  notes: '',
})
const product = Product.parse({
  id: 'p',
  name: 'Пирог',
  sku: 'Х-01',
  category: 'Хлеб',
  price: 100,
  vat: 0,
  pack: 1,
  stock: 5,
  active: true,
  unit: 'шт.',
  photo: '',
})
const buyer = {
  name: client.name,
  address: client.address,
  phone: client.phone,
  inn: '',
  outlet: client.outlet,
}
const line = {
  name: product.name,
  unit: 'шт.',
  sku: product.sku,
  qty: 4,
  pack: 1,
  lineTotal: 400,
  priceAtOrder: 100,
  vat: 0,
  discount: 0,
  tracked: true,
  productId: 'p',
}
const order = Order.parse({
  id: 'o',
  number: '1',
  created: '2026-07-01T10:00:00.000Z',
  createdOn: '2026-07-01',
  date: '2026-07-02',
  shippedOn: '2026-07-02',
  buyer,
  seller: profile,
  lines: [line],
  clientId: client.id,
  paid: 0,
  discount: 0,
  days: 0,
  total: 400,
  refunded: 100,
  comment: '',
  status: 'Отгружен',
})
const record = ReturnRecord.parse({
  id: 'a',
  number: '2',
  orderId: 'o',
  clientId: 'c',
  buyer,
  seller: profile,
  lines: [{ ...line, sourceId: 'o', qty: 1, lineTotal: 100 }],
  date: '2026-07-03',
  total: 100,
  resolution: 'Возврат денег',
  reason: 'Брак',
  photo: '',
  comment: '',
  restock: true,
})
const data = validateBackup({
  format: 'basket',
  version: 1,
  exportedAt: new Date().toISOString(),
  settings: profile,
  github: defaultDevice.github,
  clients: [client, { ...client, id: 'b', name: 'Другая точка' }],
  orders: [order],
  returns: [record],
  invoices: [
    documentMeta(order),
    documentMeta(record),
    { ...documentMeta(order), id: 's', kind: 'summary' },
  ],
  products: [product],
  syncLogs: [],
})
test('Удаление накладной зачёта не переносит возврат на следующий заказ', () => {
  const target = Order.parse({
    ...order,
    id: 'target',
    number: '3',
    date: '2026-07-04',
    status: 'Подтверждён',
    shippedOn: null,
    refunded: 0,
  })
  const next = { ...target, id: 'next', number: '4' }
  const result = pruneBackup(
    {
      ...data,
      orders: [order, target, next],
      returns: [{ ...record, deliveryMode: 'nextOrder', settlementOrderId: target.id }],
      invoices: [...data.invoices, documentMeta(target), documentMeta(next)],
    },
    [{ kind: 'order', id: target.id }],
  )
  expect(result.returns).toHaveLength(0)
  expect(result.orders.find((o) => o.id === next.id)?.returnCredit).toBe(0)
  expect(result.orders.find((o) => o.id === order.id)?.refunded).toBe(0)
})
test('Сверка включает аванс в начальное сальдо, учитывает возвраты, исключает чужие документы, черновики и повторный зачёт', () => {
  const first = {
    ...order,
    paid: 300,
    paymentChanges: [
      { date: '2026-07-01', at: '2026-07-01T10:00:00Z', before: 0, after: 100 },
      { date: '2026-07-04', at: '2026-07-04T10:00:00Z', before: 100, after: 300 },
    ],
  }
  const report = statement(
    'c',
    [
      first,
      { ...order, id: 'отменён', status: 'Отменён' },
      { ...order, id: 'чужой', clientId: 'other' },
    ],
    [record],
    { from: '2026-07-02', to: '2026-07-03' },
  )
  expect(report).toMatchObject({ opening: -100, debit: 400, credit: 100, closing: 200 })
  expect(report.rows).toHaveLength(2)
  expect(statement('c', [first], [record], { from: '2026-07-04', to: '2026-07-05' })).toMatchObject({
    opening: 200,
    credit: 200,
    closing: 0,
  })
  const withCredit = { ...first, transfers: [{ id: 'p', number: '1', amount: 100 }] }
  expect(
    statement(
      'c',
      [withCredit],
      [
        { ...record, resolution: 'Скидка', credit: 30 },
        { ...record, resolution: 'Обмен' },
      ],
      { from: '2026-07-01', to: '2026-07-04' },
    ),
  ).toMatchObject({ opening: 0, credit: 330, debit: 400, closing: 70 })
  expect(
    statement('c', [{ ...first, shippedOn: null, status: 'Подтверждён' }], [], {
      from: '2026-07-01',
      to: '2026-07-01',
    }).closing,
  ).toBe(-100)
})
test('План ждёт только работающие точки по графику, отличает пропуск от заметки и не скрывает следующую поставку', () => {
  const c = { ...client, schedule: 'Ежедневно', nextDate: '2026-07-01' }
  const date = '2026-07-01',
    target = '2026-07-02'
  for (const stage of ['Знакомство', 'Выдан образец', 'Переговоры', 'Отказ', 'Пауза'])
    expect(visitQueue([{ ...c, stage }], [], date, target)).toHaveLength(0)
  expect(visitQueue([{ ...c, stage: 'Знакомство' }], [], date)).toHaveLength(1)
  expect(visitQueue([{ ...c, schedule: 'По договорённости' }], [], date, target)).toHaveLength(0)
  const contact = { visitDate: date, at: order.created, result: 'Обсудили', stage: c.stage }
  expect(visitQueue([{ ...c, activities: [contact] }], [], date, target)).toHaveLength(1)
  const skip = { ...contact, deliveryDate: target, result: 'Пропуск поставки' }
  expect(visitQueue([{ ...c, activities: [skip] }], [], date, target)).toHaveLength(0)
  expect(visitQueue([{ ...c, activities: [skip] }], [], date, '2026-07-03')).toHaveLength(1)
  expect(
    visitQueue([c], [{ ...order, status: 'Черновик', shippedOn: null }], date, target),
  ).toHaveLength(1)
  expect(visitQueue([c], [{ ...order, status: 'Отменён', shippedOn: null }], date, target)).toHaveLength(
    1,
  )
  expect(
    visitQueue([c], [{ ...order, status: 'Подтверждён', shippedOn: null }], date, target),
  ).toHaveLength(0)
  const later = { ...c, schedule: 'Разово', activities: [{ ...skip, postponedTo: '2026-07-04' }] }
  expect(visitQueue([later], [], date, '2026-07-03')).toHaveLength(0)
  expect(visitQueue([later], [], date, '2026-07-05')).toHaveLength(1)
})
test('Старые заявки обновляют ранний этап, сохраняют ручной выбор и не завышают число покупателей', () => {
  const early = { ...client, stage: 'Знакомство' }
  expect(reconcileStages([early], [order])[0].stage).toBe('Работает')
  expect(reconcileStages([early], [{ ...order, status: 'Отменён' }])[0].stage).toBe('Знакомство')
  expect(reconcileStages([{ ...early, stage: 'Пауза' }], [order])[0].stage).toBe('Пауза')
  const later = {
    ...early,
    stage: 'Переговоры',
    activities: [{ stage: 'Переговоры', result: 'Принято решение', at: '2026-07-04T10:00:00.000Z' }],
  }
  expect(reconcileStages([later], [order])[0].stage).toBe('Переговоры')
  const report = metrics(
    [order, { ...order, id: 'two' }],
    [],
    [early, { ...early, id: 'new' }],
    { mode: 'Период', from: '2026-07-01', to: '2026-07-04' },
    '2026-07-04',
  )
  expect(report.growth).toBe(2)
  expect(report.newBuyers).toBe(1)
  expect(report.revenue).toBe(0)
})
test('График, перенос, пауза, заявки и пропуски', () => {
  expect(visitQueue([client], [], '2026-07-01')).toHaveLength(1)
  expect(visitQueue([client], [], '2026-07-02')).toHaveLength(0)
  expect(visitQueue([client], [], '2026-07-01', '2026-07-04')).toHaveLength(1)
  expect(visitQueue([client], [order], '2026-07-01')).toHaveLength(0)
  expect(
    visitQueue([client], [{ ...order, status: 'Черновик', shippedOn: null }], '2026-07-01'),
  ).toHaveLength(1)
  expect(visitQueue([{ ...client, stage: 'Пауза' }], [], '2026-07-01')).toHaveLength(0)
  const postponed = {
    ...client,
    nextDate: '2026-07-06',
    activities: [
      {
        at: order.created,
        stage: 'Работает',
        result: 'Перенос',
        visitDate: '2026-07-01',
        postponedTo: '2026-07-06',
      },
    ],
  }
  expect(visitQueue([postponed], [], '2026-07-03')).toHaveLength(0)
  expect(visitQueue([postponed], [], '2026-07-06')).toHaveLength(1)
  expect(deliveryDates('2026-07-03', '2026-07-07', 1, true)).toEqual([
    '2026-07-03',
    '2026-07-06',
    '2026-07-07',
  ])
  expect(deliveryDates('2026-07-03', '2026-07-07', 2, false)).toEqual([
    '2026-07-03',
    '2026-07-05',
    '2026-07-07',
  ])
  expect(deliveryDates('2026-07-03', '2026-07-07', 3, false)).toEqual(['2026-07-03', '2026-07-06'])
})
test('Удаление сводной накладной не пересчитывает другие документы и заказы', () => {
  const summaryInvoice = {
    ...documentMeta(order),
    id: 'summary-only',
    kind: 'summary',
    period: 'Всё время',
  } as const
  const snapshot = {
    ...data,
    invoices: [...data.invoices, summaryInvoice],
  }
  const removed = pruneBackup(snapshot, [{ kind: 'summary', id: 'summary-only' }])
  expect(removed.invoices.some((invoice) => invoice.id === 'summary-only')).toBe(false)
  expect(removed.orders).toHaveLength(1)
  expect(removed.returns).toHaveLength(1)
})
test('Выгрузка допускает сводные документы без старых orderIds после удаления исходных заявок', () => {
  const orphanSummary = {
    ...documentMeta(order),
    id: 'orphan-summary',
    kind: 'summary',
    period: 'Всё время',
    orderIds: ['already-deleted-order'],
  } as const
  const snapshot = validateBackup({
    ...data,
    orders: [],
    returns: [],
    invoices: [orphanSummary],
  })
  expect(snapshot.invoices).toHaveLength(1)
})
test('Удаление акта, накладной, сводки и клиента не оставляет ссылок. Склад корректируется один раз', () => {
  const first = pruneBackup(data, [{ kind: 'return', id: 'a' }])
  expect(first.returns).toHaveLength(0)
  expect(first.products[0].stock).toBe(4)
  expect(first.orders[0].refunded).toBe(0)
  expect(first.invoices.map((x) => x.kind)).toEqual(['order', 'summary'])
  expect(pruneBackup(first, [{ kind: 'summary', id: 's' }]).orders).toHaveLength(1)
  const second = pruneBackup(first, [{ kind: 'order', id: 'o' }])
  expect(second.invoices).toHaveLength(0)
  expect(second.products[0].stock).toBe(8)
  const third = pruneBackup(data, [{ kind: 'client', id: 'c' }])
  expect(third.clients.map((x) => x.id)).toEqual(['b'])
  expect(third.products[0].stock).toBe(8)
  expect(third.returns).toHaveLength(0)
  expect(third.invoices).toHaveLength(0)
  expect(pruneBackup(third, [{ kind: 'client', id: 'c' }])).toEqual(third)
  expect(data.clients.length).toBe(2)
})
test('После удаления выгружается чистая копия, из прежних снимков исчезает только выбранный клиент', async () => {
  const files = new Map([
    ['latest.json', JSON.stringify(data)],
    ['basket-backup-2025-01-01.json', JSON.stringify(data)],
    ['untouched.txt', 'other'],
  ])
  await db.clients.put(data.clients[1])
  await updateDevice({
    token: 'fixture',
    lastRemote: 'rev',
    pending: [{ kind: 'client', id: 'c' }],
    automatic: false,
  })
  vi.stubGlobal('navigator', { onLine: true })
  vi.stubGlobal('fetch', async (url: string, options: RequestInit) => {
    const path = new URL(url).pathname
    if (path.endsWith('basketBaza')) return Response.json({ private: true })
    if (path.endsWith('branches/main')) return Response.json({})
    if (path.endsWith('git/trees/main'))
      return Response.json({
        tree: Array.from(files, ([k]) => ({ type: 'blob', path: 'backups/' + k, sha: 'rev' })),
        truncated: false,
      })
    const file = path.split('/').pop()!
    if (options.method === 'PUT') {
      const v = JSON.parse(String(options.body))
      files.set(file, Buffer.from(v.content, 'base64').toString('utf8'))
      return Response.json({ content: { sha: 'rev' } })
    }
    if (!files.has(file)) return Response.json({}, { status: 404 })
    return new Headers(options.headers).get('accept')?.includes('raw')
      ? new Response(files.get(file))
      : Response.json({ sha: 'rev' })
  })
  try {
    await uploadBackup(true)
    const d = await getDevice()
    expect(d.pending).toEqual([])
    expect((await readSnapshot(d)).clients.map((c) => c.id)).toEqual(['b'])
    for (const [name, body] of files)
      if (name.endsWith('.json')) {
        const after = validateBackup(JSON.parse(body))
        expect(after.clients.map((c) => c.id)).toEqual(['b'])
        expect(after.orders).toHaveLength(0)
        expect(after.invoices).toHaveLength(0)
      }
    expect(files.get('untouched.txt')).toBe('other')
  } finally {
    vi.unstubAllGlobals()
  }
})

test('Переход года по Москве и поиск по нескольким полям', () => {
  expect(moscowDay('2026-12-31T20:59:59Z')).toBe('2026-12-31')
  expect(moscowDay('2026-12-31T21:00:00Z')).toBe('2027-01-01')
  expect(matches('123 елка', 'Ёлка', 'А123')).toBe(true)
  expect(matches('123 елка', 'Ёлка', 'А124')).toBe(false)
})
test('Зачёт уменьшает сумму заявки один раз, платежи разделены по дням', () => {
  const doc = {
    ...order,
    paid: 150,
    returnCredit: 90,
    paymentChanges: [{ before: 100, after: 150, date: '2026-07-04', at: '2026-07-04T10:00:00Z' }],
  }
  expect(orderAmount(doc)).toBe(310)
  expect(orderAmount({ ...doc, returnCredit: 450 })).toBe(0)
  expect(
    collections([doc, { ...doc, status: 'Отменён' }], '2026-07-02', '2026-07-04').map((x) => [
      x.date,
      x.after - x.before,
    ]),
  ).toEqual([
    ['2026-07-02', 100],
    ['2026-07-04', 50],
  ])
  expect(collections([doc], '2026-07-03')).toEqual([])
})
