import 'fake-indexeddb/auto'
import { allocateCredits } from '@/entities/orders/allocateCredits'
import { transferred } from '@/entities/orders/transferred'
import { balance } from '@/entities/orders/balance'
import { buildReport } from '@/entities/analytics/buildReport'
import { clientInvoiceList } from '@/entities/orders/clientInvoiceList'
import { orderCardStatus } from '@/entities/orders/orderCardStatus'
import { analyticsScope } from '@/entities/analytics/analyticsScope'
import { emptyFilters } from '@/entities/analytics/emptyFilters'
import { reportViews } from '@/entities/analytics/reportViews'
import type { AnalyticsTab } from '@/types/AnalyticsTab'
import { readData } from '@/shared/db/readData'
import { productShares } from '@/entities/analytics/productShares'
import { sum } from '@/shared/lib/sum'
import { monthProgress } from '@/entities/metrics/monthProgress'
import { inactiveSince } from '@/entities/clients/inactiveSince'
import { payments } from '@/entities/metrics/payments'
import { routeUrl } from '@/features/clients/routeUrl'
import { expect, test, vi } from 'vitest'
import { Product } from '@/types/Product'
import { Order } from '@/types/Order'
import { ReturnRecord } from '@/types/ReturnRecord'
import { Client } from '@/types/Client'
import { db } from '@/shared/db/db'
import { profile } from '@/shared/db/profile'
import { day } from '@/shared/lib/day'
import { documentMeta } from '@/features/pdf/documentMeta'
import { snapshotLine } from '@/entities/orders/snapshotLine'
import { returnLine } from '@/entities/orders/returnLine'
import { prepareReturn } from '@/features/returns/prepareReturn'
import { saveReturn } from '@/features/returns/saveReturn'
import { saveOrder } from '@/features/orders/saveOrder'
import { markPaid } from '@/features/orders/markPaid'
import { metrics } from '@/entities/metrics/metrics'
import { makePeriod } from '@/shared/lib/makePeriod'
import { validateBackup } from '@/features/sync/validateBackup'
import { exportBackupJson } from '@/features/sync/exportBackupJson'
import { checkReturnedLines } from '@/features/orders/checkReturnedLines'
import { saveProduct } from '@/features/catalog/saveProduct'
import { shipmentDay } from '@/entities/orders/shipmentDay'
import { priorClientDebt } from '@/entities/orders/priorClientDebt'
import { guardOrderChange } from '@/features/orders/guardOrderChange'
import { shipOrder } from '@/features/orders/shipOrder'
import { attachPendingReturns } from '@/features/returns/attachPendingReturns'
import { markReturnDelivered } from '@/features/returns/markReturnDelivered'
import { reconcileReturnCredits } from '@/entities/returns/reconcileReturnCredits'
vi.mock('@/features/pdf/buildInvoicePdf', () => ({ buildInvoicePdf: async () => undefined }))
const product = Product.parse({
  id: 'sku',
  sku: 'Х-1',
  name: 'Хлеб',
  category: 'Хлеб',
  price: 100,
  vat: 0,
  pack: 1,
  stock: 10,
  unit: 'шт.',
  active: true,
  photo: '',
})
const line = { ...snapshotLine(product, 4), tracked: true }
const buyer = { name: 'Магазин', outlet: 'Лавка', address: 'Адрес', phone: '00000000', inn: '' }
const order = Order.parse({
  id: 'order',
  number: '1',
  date: day(4),
  created: new Date().toISOString(),
  createdOn: day(),
  shippedOn: day(),
  clientId: 'client',
  buyer,
  seller: profile,
  days: 0,
  status: 'Отгружен',
  lines: [line],
  discount: 0,
  total: 400,
  paid: 0,
  comment: '',
})
const record = ReturnRecord.parse({
  id: 'act',
  number: '1',
  orderId: 'order',
  date: day(),
  clientId: 'client',
  buyer,
  seller: profile,
  reason: 'Брак',
  photo: '',
  comment: '',
  total: 100,
  restock: true,
  resolution: 'Возврат денег',
  deliveryMode: 'nextOrder',
  lines: [returnLine(order.id, line, 1, [])],
})
test('Артикул товара может отсутствовать', () => {
  const withoutSku = Product.parse({
    ...product,
    id: 'without-sku',
    sku: undefined,
    barcode: '',
    manufacturer: '',
  })
  expect(withoutSku.sku).toBe('')
})
test('Отменённые накладные видны в карточке клиента и фильтруются по дате плана', () => {
  const cancelled = Order.parse({
    ...order,
    status: 'Отменён',
    shippedOn: null,
    date: day(),
  })
  const period = makePeriod('Сегодня', day())
  expect(orderCardStatus(cancelled)).toBe('Отменена')
  expect(clientInvoiceList([cancelled], [], order.clientId, period, 'Все')).toEqual([cancelled])
  expect(clientInvoiceList([cancelled], [], order.clientId, period, 'Отменённые')).toEqual([
    cancelled,
  ])
  expect(clientInvoiceList([cancelled], [], order.clientId, period, 'Оплаченные')).toEqual([])
  expect(
    clientInvoiceList([cancelled], [], order.clientId, makePeriod('7 дней', day(-30)), 'Все'),
  ).toEqual([])
})
test('Возврат исключает другого клиента, чужую накладную, подмену, повторы и превышение', () => {
  const original = prepareReturn(record, [], [order], [product])
  expect(original.total).toBe(100)
  for (const fragment of [
    { clientId: 'another' },
    { orderId: 'another' },
    { lines: [{ ...record.lines[0], productId: 'another' }] },
    { lines: [{ ...record.lines[0], qty: 5 }] },
    { lines: [...record.lines, ...record.lines] },
  ]) {
    expect(() => prepareReturn({ ...record, ...fragment }, [], [order], [product])).toThrow()
  }
  expect(() => prepareReturn(record, [], [{ ...order, shippedOn: null }], [product])).toThrow()
  expect(prepareReturn({ ...record, id: 'next' }, [record], [order], [product]).total).toBe(100)
  expect(() =>
    prepareReturn(
      { ...record, id: 'next', lines: [{ ...record.lines[0], qty: 4 }] },
      [record],
      [order],
      [product],
    ),
  ).toThrow(/Количество больше/)
  const changed = prepareReturn(
    { ...record, lines: [{ ...record.lines[0], qty: 3, lineTotal: 1 }] },
    [],
    [order],
    [product],
    record,
  )
  expect(changed.total).toBe(300)
  expect(() =>
    checkReturnedLines({ ...order, lines: [{ ...line, qty: 3 }] }, [record, changed]),
  ).toThrow()
})
test('Дата создания блокирует изменения независимо от плана, старые записи читаются', () => {
  const previous = { ...order, createdOn: day(-1) }
  expect(() => guardOrderChange({ ...previous, date: day() }, previous, 'edit')).toThrow(/день создания/)
  expect(shipmentDay({ ...previous, shippedOn: undefined })).toBe(previous.date)
  expect(shipmentDay({ ...previous, shippedOn: undefined, status: 'Подтверждён' })).toBeNull()
  expect(shipmentDay({ ...previous, status: 'Оплачен', shippedOn: null })).toBeNull()
  const m = metrics(
    [order, { ...order, id: 'other', status: 'Оплачен', paid: 400, shippedOn: null }],
    [record],
    [],
    makePeriod('Сегодня', day()),
    day(),
  )
  expect([m.revenue, m.debt, m.count]).toEqual([0, 400, 1])
  expect(
    metrics([order], [{ ...record, resolution: 'Обмен' }], [], makePeriod('Сегодня', day()), day())
      .revenue,
  ).toBe(0)
})
test('План и давность покупок на границе месяца, просрочка и старые отгрузки', () => {
  const today = '2026-03-30'
  const last = { ...order, shippedOn: '2026-03-22', date: '2026-04-04', days: 7 }
  const booked = {
    ...order,
    clientId: '2',
    date: '2026-03-31',
    shippedOn: null,
    status: 'Подтверждён' as const,
  }
  const next = { ...booked, clientId: '3', date: '2026-04-01' }
  const past = { ...last, clientId: '3', shippedOn: '2026-02-20' }
  const lost = inactiveSince([last, booked, next, past], today, 8)
  expect([...lost.keys()]).toEqual(['client'])
  expect(inactiveSince([last], today, 9).size).toBe(0)
  const act = { ...record, date: '2026-03-27' }
  const monthly = monthProgress([last, booked, next, past], [act], today, 1000)
  expect(monthly).toEqual({ revenue: 0, left: 1000, scheduled: 400, forecast: 400, percent: 0 })
  expect(payments([last, booked], [act], today)).toMatchObject({ debt: 400, overdue: 400 })
  expect(payments([{ ...last, paid: 400 }], [act], today)).toMatchObject({
    debt: 0,
    overdue: 0,
    credit: 0,
  })
})
test('Склад, оплата, возврат брака, обмен, скидка и связанные документы меняются атомарно', async () => {
  const client = Client.parse({
    ...buyer,
    id: 'client',
    contact: 'Имя',
    localityType: 'Город',
    locality: 'Город',
    street: 'Улица',
    house: '1',
    district: '',
    days: 0,
    schedule: 'Пн',
    gps: '',
    photo: '',
    notes: '',
    created: day(),
    kind: 'Магазин',
  })
  expect(new URL(routeUrl(client, 'google')).searchParams.has('origin')).toBe(false)
  expect(new URL(routeUrl({ ...client, gps: '50, 30' }, 'yandex')).searchParams.get('rtext')).toBe(
    '~50,30',
  )
  await db.clients.put(client)
  await db.products.put(product)
  const draft = Order.parse({ ...order, status: 'Подтверждён', shippedOn: null })
  await saveOrder(draft)
  expect((await db.products.get('sku'))?.stock).toBe(6)
  await expect(saveProduct({ ...product, stockMode: 'daily' })).rejects.toThrow(/Товар в заявке/)
  const active = (await db.orders.get(order.id))!
  await shipOrder(active)
  await expect(shipOrder(active)).rejects.toThrow()
  const delivered = (await db.orders.get(order.id))!
  await db.invoices.put({
    ...documentMeta(delivered),
    id: 'summary',
    kind: 'summary',
    received: 0,
    pdf: 'JVBERi0=',
  })
  await markPaid(delivered, 150)
  expect((await db.products.get('sku'))?.stock).toBe(6)
  expect((await db.invoices.get('summary'))?.received).toBe(150)
  expect((await db.invoices.get('summary'))?.pdf).toBeUndefined()
  await expect(
    saveReturn({ ...record, id: 'without-discount', resolution: 'Скидка', credit: 0 }),
  ).rejects.toThrow(/Укажите сумму или процент скидки/)
  await saveReturn(record)
  await expect(
    saveReturn({
      ...record,
      id: 'duplicate',
      lines: [{ ...record.lines[0], qty: 4 }],
    }),
  ).rejects.toThrow(/Количество больше/)
  expect((await db.products.get('sku'))?.stock).toBe(7)
  const current = (await db.returns.get('act'))!
  const exchange = { ...current, restock: false, resolution: 'Обмен' as const }
  await saveReturn(exchange, current)
  expect((await db.products.get('sku'))?.stock).toBe(5)
  await expect(saveReturn(record, current)).rejects.toThrow(/уже изменён/)
  const exchanged = (await db.returns.get('act'))!
  expect(exchanged.replacements?.[0].productId).toBe('sku')
  const discount = { ...exchanged, resolution: 'Скидка' as const, credit: 50 }
  await saveReturn({ ...discount, credit: 401 }, exchanged)
  expect((await db.products.get('sku'))?.stock).toBe(6)
  await saveReturn(discount, (await db.returns.get('act'))!)
  expect((await db.products.get('sku'))?.stock).toBe(6)
  expect((await db.invoices.get('summary'))?.total).toBe(400)
  expect((await db.orders.get('order'))?.total).toBe(400)
  const snapshot = validateBackup(await exportBackupJson())
  expect(snapshot.returns).toHaveLength(1)
  snapshot.returns[0].lines[0].sku = 'fake'
  expect(() => validateBackup(snapshot)).toThrow(/не соответствует/)
  const next = Order.parse({
    ...delivered,
    id: 'next-delivery',
    number: '2',
    created: new Date().toISOString(),
    date: day(1),
    createdOn: day(),
    shippedOn: null,
    status: 'Подтверждён',
    paid: 0,
  })
  await saveOrder(next)
  expect((await db.orders.get(next.id))?.includedReturnIds).toEqual(['act'])
  expect((await db.returns.get('act'))?.settlementOrderId).toBe(next.id)
  const pendingAct = (await db.returns.get('act'))!
  const standalone = { ...pendingAct, deliveryMode: 'standalone' as const, deliveryDate: day(1) }
  await saveReturn(standalone, pendingAct)
  expect((await db.orders.get(next.id))?.includedReturnIds).toBeUndefined()
  await markReturnDelivered('act')
  expect((await db.returns.get('act'))?.deliveryMode).toBe('standalone')
  expect((await db.returns.get('act'))?.deliveredOn).toBe(day())
  expect(validateBackup(await exportBackupJson()).returns[0].deliveredOn).toBe(day())
})

test('Долг по прошлым отгрузкам суммируется только для клиента заявки', () => {
  const request = {
    ...order,
    id: 'request',
    date: day(),
    shippedOn: null,
    status: 'Подтверждён' as const,
  }
  const previousInvoice = {
    ...order,
    id: 'previous-invoice',
    date: day(-1),
    shippedOn: day(-1),
    paid: 100,
  }
  const laterInvoice = {
    ...order,
    id: 'later-invoice',
    date: day(1),
    shippedOn: day(1),
  }
  const otherClientInvoice = {
    ...previousInvoice,
    id: 'other-client-invoice',
    clientId: 'other-client',
  }

  expect(priorClientDebt(request, [request, previousInvoice, laterInvoice, otherClientInvoice], [])).toBe(
    300,
  )
})

test('Срок хранения ограничивает обмен, но не обычный возврат', () => {
  const unexpiredLine = { ...line, expires: day(1) }
  const unexpiredOrder = Order.parse({ ...order, lines: [unexpiredLine] })
  const unexpiredReturn = {
    ...record,
    lines: [returnLine(unexpiredOrder.id, unexpiredLine, 1, [])],
  }

  expect(() => prepareReturn(unexpiredReturn, [], [unexpiredOrder], [product])).not.toThrow()
  expect(() =>
    prepareReturn(
      { ...unexpiredReturn, resolution: 'Обмен' },
      [],
      [unexpiredOrder],
      [product],
    ),
  ).toThrow(/Срок хранения товара ещё не истёк/)
})

test('Зачёт сначала закрывает старейший долг, затем заявку, не затрагивает другого клиента и не повторяется', () => {
  const source = { ...order, paid: 400, total: 250, adjustment: 150 }
  const debt = { ...order, id: 'debt', number: 'Д', paid: 350, shippedOn: day(-1) }
  const open = { ...order, id: 'next', number: 'Б', shippedOn: null, status: 'Подтверждён' as const }
  const stranger = { ...debt, id: 'stranger', clientId: 'Клиент 2' }
  const draft = { ...order, id: 'draft', shippedOn: null, status: 'Черновик' as const }
  const batch = allocateCredits([source, open, debt, stranger, draft])
  expect(batch.map(balance)).toEqual([0, 300, 0, 50, 400])
  expect(batch.map(transferred)).toEqual([-150, 100, 50, 0, 0])
  expect(allocateCredits(batch)).toEqual(batch)
  expect(batch[2].status).toBe('Оплачен')
  expect(batch[1].status).toBe('Частично оплачен')
  expect(
    allocateCredits([{ ...source, total: 400, adjustment: 0 }, ...batch.slice(1)]).map(transferred),
  ).toEqual([0, 0, 0, 0, 0])
})
test('Ожидающие возвраты прикрепляются только к ближайшей подтверждённой поставке', () => {
  const pending = ReturnRecord.parse({ ...record, id: 'pending' })
  const legacy = ReturnRecord.parse({ ...record, id: 'legacy', deliveryMode: undefined })
  const standalone = ReturnRecord.parse({
    ...record,
    id: 'standalone',
    deliveryMode: 'standalone',
    deliveryDate: day(2),
  })
  const delivered = ReturnRecord.parse({
    ...record,
    id: 'delivered',
    deliveryMode: 'delivered',
    deliveredOn: day(),
  })
  const soon = { ...order, id: 'soon', date: day(1), shippedOn: null, status: 'Подтверждён' as const }
  const later = { ...soon, id: 'later', date: day(2) }
  const assignment = attachPendingReturns([later, soon], [pending, standalone, delivered, legacy])
  const assigned = assignment.orders,
    assignedRecords = assignment.records
  expect(assigned.find((candidate) => candidate.id === 'soon')?.includedReturnIds).toEqual([
    'pending',
  ])
  expect(assigned.find((candidate) => candidate.id === 'later')?.includedReturnIds).toBeUndefined()
  expect(assignedRecords.find((candidate) => candidate.id === 'pending')?.settlementOrderId).toBe(
    'soon',
  )
  expect(assignedRecords.find((candidate) => candidate.id === 'standalone')?.settlementOrderId).toBe(
    'soon',
  )
  expect(assignedRecords.find((candidate) => candidate.id === 'delivered')?.settlementOrderId).toBe(
    'soon',
  )
  expect(assigned.find((candidate) => candidate.id === 'soon')?.includedReturnIds).toEqual([
    'pending',
  ])
})
test('Возврат, одобренный после 18:00, ждёт новую заявку после одобрения', () => {
  const approvedAt = '2026-03-10T15:00:00.000Z'
  const pending = ReturnRecord.parse({
    ...record,
    id: 'after-cutoff',
    attachAfterCreatedAt: approvedAt,
  })
  const existing = {
    ...order,
    id: 'existing',
    created: '2026-03-10T14:59:59.999Z',
    date: day(1),
    shippedOn: null,
    status: 'Подтверждён' as const,
  }
  const next = {
    ...existing,
    id: 'next',
    created: '2026-03-10T15:00:00.000Z',
    date: day(2),
  }
  const assignment = attachPendingReturns([existing, next], [pending])
  expect(assignment.records[0].settlementOrderId).toBe('next')
  expect(assignment.orders.find((candidate) => candidate.id === 'existing')?.includedReturnIds).toBeUndefined()
  expect(assignment.orders.find((candidate) => candidate.id === 'next')?.includedReturnIds).toEqual([
    'after-cutoff',
  ])
})
test('Уже доставленный возврат без накладной не уменьшает исходную накладную повторно', () => {
  const delivered = ReturnRecord.parse({
    ...record,
    deliveryMode: 'delivered',
    deliveredOn: day(),
  })
  const [reconciled] = reconcileReturnCredits([order], [delivered])
  expect(reconciled.refunded).toBe(0)
  expect(reconciled.adjustment).toBe(0)
  expect(reconciled.returnCredit).toBe(0)
})
test('Возврат при доставке уменьшает только текущую накладную, процент считается от неё', async () => {
  const client = Client.parse({
    ...buyer,
    id: 'settlement-client',
    contact: 'Имя',
    localityType: 'Город',
    locality: 'Город',
    street: 'Улица',
    house: '1',
    district: '',
    days: 0,
    schedule: 'Пн',
    gps: '',
    photo: '',
    notes: '',
    created: day(),
    kind: 'Магазин',
  })
  await db.clients.put(client)
  await db.products.put({ ...product, stock: 20 })
  const source = Order.parse({
    ...order,
    id: 'settlement-source',
    clientId: client.id,
    status: 'Отгружен',
    shippedOn: day(),
    paid: 400,
  })
  await db.orders.put(source)
  const current = Order.parse({
    ...order,
    id: 'onsite-delivery',
    number: '002',
    clientId: client.id,
    date: day(1),
    status: 'Подтверждён',
    shippedOn: null,
    paid: 0,
  })
  await saveOrder(current)
  const act = ReturnRecord.parse({
    ...record,
    id: 'onsite-act',
    orderId: source.id,
    clientId: client.id,
    resolution: 'Скидка',
    credit: 0,
    discountRate: 10,
    settlementOrderId: current.id,
    lines: [returnLine(source.id, line, 1, [])],
  })
  await saveReturn(act)
  const unchangedSource = (await db.orders.get(source.id))!,
    adjustedDelivery = (await db.orders.get(current.id))!
  expect(unchangedSource.total).toBe(400)
  expect(unchangedSource.refunded).toBe(0)
  expect(balance(unchangedSource)).toBe(0)
  expect(adjustedDelivery.returnCredit).toBe(40)
  expect(adjustedDelivery.includedReturnIds).toEqual([act.id])
  expect(balance(adjustedDelivery)).toBe(360)
  expect(validateBackup(await exportBackupJson()).returns[0].settlementOrderId).toBe(current.id)
})
test('Оплаченная поставка, зачёт в следующих накладных, правка акта и восстановление остатков расчёта', async () => {
  const buyer2 = Client.parse({
    ...buyer,
    id: '2',
    contact: 'Контакт',
    localityType: 'Город',
    locality: 'Киров',
    street: 'Лесная',
    house: '1',
    district: 'Парк',
    days: 1,
    schedule: 'Пн',
    gps: '',
    photo: '',
    notes: '',
    created: day(),
    kind: 'Магазин',
  })
  await db.clients.put(buyer2)
  await db.products.put({ ...product, stock: 50 })
  const initial = {
    ...order,
    clientId: buyer2.id,
    id: 'source',
    number: '001',
    status: 'Подтверждён' as const,
    shippedOn: null,
  }
  await saveOrder(initial)
  await shipOrder((await db.orders.get('source'))!, 400)
  const act = {
    ...record,
    orderId: initial.id,
    clientId: '2',
    id: 'cash',
    lines: [returnLine(initial.id, line, 1, [])],
  }
  await saveReturn(act)
  expect(balance((await db.orders.get('source'))!)).toBe(0)
  const planned = { ...initial, id: 'next', number: '002' }
  await saveOrder(planned)
  const adjusted = (await db.orders.get(planned.id))!
  expect(balance(adjusted)).toBe(300)
  expect(adjusted.returnCredit).toBe(100)
  expect(transferred(adjusted)).toBe(0)
  await expect(shipOrder(adjusted, 400)).rejects.toThrow(/остаток/)
  expect(balance((await db.orders.get('source'))!)).toBe(0)
  await expect(markPaid(adjusted, 400)).rejects.toThrow()
  await shipOrder(adjusted, 150)
  expect(balance((await db.orders.get(planned.id))!)).toBe(150)
  const issued = (await db.returns.get('cash'))!
  await saveReturn({ ...issued, resolution: 'Скидка', credit: 70 }, issued)
  const partial = (await db.orders.get(planned.id))!
  expect(balance(partial)).toBe(180)
  expect(partial.paid).toBe(150)
  await markPaid(partial, 330)
  const newer = (await db.returns.get('cash'))!
  await saveReturn({ ...newer, resolution: 'Обмен' }, newer)
  expect(balance((await db.orders.get(planned.id))!)).toBe(-30)
  const exchange = (await db.returns.get('cash'))!
  await saveReturn({ ...exchange, resolution: 'Возврат денег' }, exchange)
  expect(balance((await db.orders.get(planned.id))!)).toBe(-30)
  expect(balance((await db.orders.get('source'))!)).toBe(0)
  const copy = validateBackup(await exportBackupJson())
  copy.orders.find((o) => o.id === planned.id)!.returnCredit! += 1
  expect(() => validateBackup(copy)).toThrow(/состав заказа/)
  const data = { ...(await readData()), today: day(), online: true }
  const scope = analyticsScope(data, makePeriod('Сегодня', day()), { ...emptyFilters, clientId: '2' })
  expect(scope.current.revenue).toBe(730)
  expect(
    analyticsScope(
      { ...data, settings: { ...data.settings, deductReturns: true } },
      makePeriod('Сегодня', day()),
      { ...emptyFilters, clientId: '2' },
    ).current.revenue,
  ).toBe(700)
  expect(scope.current.gross).toBe(800)
  expect(scope.current.debt).toBe(0)
  expect(scope.current.credit).toBe(30)
  expect(scope.payments.map((e) => e.amount).sort((a, b) => a - b)).toEqual([150, 180, 400])
  const overview = buildReport('Обзор', 'Динамика', scope)
  expect(overview.columns[5][0]).toBe('Возвраты')
  expect(overview.columns.every(([name]) => name.length <= 24)).toBe(true)
  expect(sum(overview.rows.map((row) => Number(row.values[5])))).toBe(scope.refunds.length)
  expect(
    overview.rows.every((row) =>
      row.values.some(
        (value) => (typeof value === 'number' && value !== 0) || (typeof value === 'string' && value),
      ),
    ),
  ).toBe(true)
  const cancelledOrder = Order.parse({
    ...order,
    id: 'cancelled-overview',
    number: 'cancelled-overview',
    clientId: '2',
    date: day(),
    shippedOn: null,
    status: 'Отменён',
  })
  const cancelledScope = analyticsScope(
    { ...data, orders: [...data.orders, cancelledOrder] },
    makePeriod('Сегодня', day()),
    { ...emptyFilters, clientId: '2' },
  )
  const cancelledReport = buildReport('Обзор', 'Динамика', cancelledScope)
  const cancelledColumn = cancelledReport.columns.findIndex(([name]) => name.includes('Отменено'))
  expect(sum(cancelledReport.rows.map((row) => Number(row.values[cancelledColumn])))).toBe(1)
  for (const tab of Object.keys(reportViews) as AnalyticsTab[])
    for (const view of reportViews[tab]) {
      const r = buildReport(tab, view, scope)
      for (const row of r.rows) {
        expect(row.values.length).toBe(r.columns.length)
        expect(row.values.every((v) => typeof v === 'string' || Number.isFinite(v))).toBe(true)
      }
      if (['Товары', 'Клиенты', 'Обзор'].includes(tab))
        expect(sum(r.rows.map((v) => Number(v.values[0])))).toBe(scope.current.revenue)
    }
})
test('Распределение скидок сходится до копейки', () => {
  const shares = productShares({ ...order, total: 10.01, lines: [line, line, line] })
  expect(sum(shares.map((x) => x.amount))).toBe(10.01)
})
