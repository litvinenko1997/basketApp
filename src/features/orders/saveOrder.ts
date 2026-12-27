import { fulfilment } from '@/entities/catalog/fulfilment'
import { Order } from '@/types/Order'
import { db } from '@/shared/db/db'
import { posted } from '@/entities/orders/posted'
import { createDocument } from '@/features/pdf/createDocument'
import { sum } from '@/shared/lib/sum'
export async function saveOrder(raw: Order, previous?: Order) {
  const order = Order.parse(raw)
  if (
    order.lines.some((l) => l.qty % l.pack !== 0) ||
    sum(order.lines.map((l) => l.lineTotal)) !==
      Math.round((order.total + (order.adjustment ?? 0)) * 100) / 100
  )
    throw Error('Проверьте кратность и сумму позиций')
  if (order.paid > order.total + (order.adjustment ?? 0) + 0.001)
    throw Error('Оплата превышает сумму заказа')
  if (!previous || !posted(previous)) {
    const products = await db.products.bulkGet(order.lines.map((l) => l.productId))
    order.lines = order.lines.map((l, i) => fulfilment(l, products[i], order.date))
  }
  const invoice = await createDocument(order)
  await db.transaction('rw', [db.orders, db.products, db.invoices, db.returns, db.clients], async () => {
    const current = await db.orders.get(order.id)
    if (JSON.stringify(current) !== JSON.stringify(previous))
      throw Error('Заказ уже изменён. Обновите страницу.')
    if (!(await db.clients.get(order.clientId))) throw Error('Выберите клиента')
    if (previous && posted(previous) && !posted(order)) {
      if (
        previous.paid ||
        (await db.returns.filter((r) => r.lines.some((l) => l.sourceId === order.id)).count())
      )
        throw Error('Нельзя отменить заказ с оплатой или возвратом')
      if (
        (await db.invoices.where('kind').equals('summary').toArray()).some((d) =>
          d.orderIds.includes(order.id),
        )
      )
        throw Error('Заказ уже включён в сводную накладную')
    }
    if (!previous || !posted(previous)) {
      for (const l of order.lines) {
        const p = await db.products.get(l.productId)
        if (!p?.active) throw Error(l.name + ' недоступен в каталоге')
        if (posted(order)) {
          if (p.expires && p.expires < order.date)
            throw Error(l.name + ' — срок годности истечёт к дате отгрузки')
          if (p.produced && p.produced > order.date)
            throw Error(l.name + ' — проверьте дату изготовления')
          if (p.stockMode !== 'tracked') continue
          if (l.qty > p.stock) throw Error(l.name + ' — остаток ' + p.stock + ' ' + p.unit)
          await db.products.update(p.id, { stock: p.stock - l.qty })
        }
      }
    } else if (!posted(order)) {
      for (const l of previous.lines) {
        const p = await db.products.get(l.productId)
        if (p?.stockMode === 'tracked' && l.tracked !== false)
          await db.products.update(p.id, { stock: p.stock + l.qty })
      }
    }
    await db.orders.put(order)
    await db.invoices.put(invoice)
  })
}
