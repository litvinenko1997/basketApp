import { balance } from '@/entities/orders/balance'
import { shippingPreview } from '@/entities/orders/shippingPreview'
import { recordPayment } from '@/entities/orders/recordPayment'
import { commitDocuments } from './commitDocuments'
import { Order } from '@/types/Order'
import type { OrderAction } from '@/types/OrderAction'
import { db, actors } from '@/shared/db/db'
import { posted } from '@/entities/orders/posted'
import { prepareDocuments } from './prepareDocuments'
import { sum } from '@/shared/lib/sum'
import { guardOrderChange } from '@/features/orders/guardOrderChange'
import { reserveOrder } from '@/features/orders/reserveOrder'
import { fulfilment } from '@/entities/catalog/fulfilment'
import { minimumFor } from '@/entities/orders/minimumFor'
import { settleStatus } from '@/entities/orders/settleStatus'
import { shipmentDay } from '@/entities/orders/shipmentDay'
import { repriceLine } from '@/entities/orders/repriceLine'
import { checkReturnedLines } from '@/features/orders/checkReturnedLines'
import { money } from '@/shared/lib/money'
import { profile } from '@/shared/db/profile'
import { applyVisit } from '@/features/clients/applyVisit'
export async function saveOrder(
  raw: Order,
  previous?: Order,
  action: OrderAction = 'edit',
  split?: { cash: number; transfer: number; bank: number },
  clearCart = false,
  fromClient = false,
) {
  guardOrderChange(raw, previous, action)
  const order = Order.parse({ ...raw, paymentChanges: recordPayment(previous, raw.paid) })
  if (split && previous && previous.paid !== raw.paid) {
    if (
      Object.values(split).some((v) => !Number.isFinite(v) || v * (raw.paid - previous.paid) < 0) ||
      sum(Object.values(split)) !== sum([raw.paid, -previous.paid])
    )
      throw Error('Проверьте распределение оплаты')
    const last = order.paymentChanges?.at(-1)
    if (last) last.split = split
  }
  if (action === 'cancel') delete order.includedReturnIds
  if (
    new Set(order.lines.map((l) => l.productId)).size !== order.lines.length ||
    order.lines.some(
      (l) =>
        l.qty % l.pack ||
        l.discount !== order.discount ||
        l.lineTotal !== repriceLine(l, l.qty, l.discount).lineTotal,
    ) ||
    sum(order.lines.map((l) => l.lineTotal)) !== sum([order.total, order.adjustment ?? 0])
  )
    throw Error('Проверьте состав, кратность и сумму позиций')
  if (order.total < (order.refunded ?? 0) || order.paid > order.total + (order.adjustment ?? 0) + 0.001)
    throw Error('Сумма заказа ниже суммы оплат или возвратов')
  order.shippedOn = action === 'ship' ? raw.shippedOn : previous ? shipmentDay(previous) : null
  order.status = settleStatus(order)
  if (['edit', 'confirm', 'ship'].includes(action)) {
    const products = await db.products.bulkGet(order.lines.map((l) => l.productId))
    order.lines = order.lines.map((l, i) => {
      const old =
        previous && posted(previous)
          ? previous.lines.find((x) => x.productId === l.productId)
          : undefined
      const enriched = fulfilment(l, products[i], order.shippedOn ?? order.date)
      return old ? { ...enriched, tracked: old.tracked } : enriched
    })
  }
  const ids = [...new Set([order.clientId, previous?.clientId ?? order.clientId])]
  const originals = await db.orders.where('clientId').anyOf(ids).toArray()
  const returnHistory = await db.returns.where('clientId').anyOf(ids).toArray()
  if (action === 'ship' && previous && order.shippedOn) {
    const due = balance(shippingPreview(originals, previous, order.shippedOn))
    if (order.paid > sum([previous.paid, Math.max(0, due)]))
      throw Error('Оплата превышает остаток после зачёта. Обновите заявку.')
  }
  const prepared = await prepareDocuments(originals, [order], returnHistory)
  await db.transaction(
    'rw',
    [db.orders, db.products, db.invoices, db.returns, db.clients, db.settings],
    async (tx) => {
      if (fromClient) actors.set(tx, 'Клиент')
      const current = await db.orders.get(order.id)
      if (
        JSON.stringify(current) !== JSON.stringify(previous) &&
        originals.some((o) => o.invoiceDeleted && o.clientId === order.clientId)
      )
        throw Error(
          'Проверьте ранее скрытые накладные клиента в разделе «Возвраты» и завершите удаление перед изменением заявки.',
        )
      if (JSON.stringify(current) !== JSON.stringify(previous))
        throw Error('Заказ уже изменён. Откройте его заново.')
      guardOrderChange(raw, current, action)
      const client = await db.clients.get(order.clientId)
      if (!client) throw Error('Выберите клиента')
      if (
        JSON.stringify(await db.returns.where('clientId').anyOf(ids).toArray()) !==
        JSON.stringify(returnHistory)
      )
        throw Error('Возвраты клиента изменились. Откройте заявку заново.')
      if (action !== 'payment') {
        if (posted(order) && (action === 'edit' || action === 'confirm')) {
          if (
            (!current || !posted(current) || current.clientId !== order.clientId) &&
            client.blockCredit &&
            client.creditLimit !== undefined &&
            originals
              .filter((o) => o.clientId === client.id && shipmentDay(o))
              .reduce((s, o) => s + Math.max(0, balance(o)), 0) >= client.creditLimit
          )
            throw Error('Достигнут лимит задолженности клиента')
          const settings = await db.settings.get('profile')
          const minimum = minimumFor(settings?.id === 'profile' ? settings : profile, client)
          if (order.total < minimum)
            throw Error(
              'Минимальный заказ ' +
                money(minimum) +
                '. Добавьте ещё на ' +
                money(sum([minimum, -order.total])),
            )
        }
        if (current && posted(current) && (action === 'edit' || action === 'cancel')) {
          const history = await db.returns.where('clientId').equals(current.clientId).toArray()
          checkReturnedLines(order, history)
        }
        await reserveOrder(order, current)
      }
      await commitDocuments(ids, originals, prepared.changes)
      for (const record of prepared.returns) {
        const before = returnHistory.find((item) => item.id === record.id)
        if (before && JSON.stringify(before) !== JSON.stringify(record)) await db.returns.put(record)
      }
      if (!current || current.clientId !== order.clientId || action === 'confirm' || action === 'ship')
        await applyVisit(order)
      if ((!current && !fromClient) || clearCart) await db.settings.delete('workspace')
    },
  )
}
