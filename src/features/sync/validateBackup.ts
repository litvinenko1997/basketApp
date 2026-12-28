import { allocateCredits } from '@/entities/orders/allocateCredits'
import { validateReturnLinks } from './validateReturnLinks'
import { cashRefund } from '@/entities/orders/cashRefund'
import { Backup } from '@/types/Backup'
import { sum } from '@/shared/lib/sum'
import { posted } from '@/entities/orders/posted'
import { remaining } from '@/entities/orders/remaining'
import { repriceLine } from '@/entities/orders/repriceLine'
export function validateBackup(input: unknown) {
  const parsed = Backup.safeParse(input)
  if (!parsed.success)
    throw Error(
      'Неверный формат копии. Проверьте раздел ' + (parsed.error.issues[0]?.path.join('.') || 'basket'),
    )
  const data = parsed.data
  for (const table of [
    data.clients,
    data.orders,
    data.products,
    data.returns,
    data.invoices,
    data.syncLogs,
  ])
    if (new Set(table.map((x) => x.id)).size !== table.length)
      throw Error('Повторяющиеся идентификаторы')
  if (new Set(data.products.map((p) => p.sku)).size !== data.products.length)
    throw Error('Повторяющиеся артикулы')
  const clients = new Set(data.clients.map((c) => c.id)),
    orders = new Map(data.orders.map((o) => [o.id, o]))
  validateReturnLinks(data.returns, orders)
  const docs = new Map(data.invoices.map((i) => [i.id, i]))
  for (const r of [...data.orders, ...data.returns]) {
    const invoice = docs.get(r.id)
    if (
      !clients.has(r.clientId) ||
      !invoice ||
      invoice.clientId !== r.clientId ||
      invoice.total !== r.total ||
      invoice.kind !== ('paid' in r ? 'order' : 'return') ||
      sum(r.lines.map((l) => l.lineTotal)) !==
        Math.round((r.total + ('paid' in r ? (r.adjustment ?? 0) : 0)) * 100) / 100
    )
      throw Error('Нарушена связь между документами и клиентами')
    if ('paid' in r) {
      const log = r.paymentChanges ?? []
      if (
        log.length &&
        (log[log.length - 1].after !== r.paid ||
          log.some((e, i) => e.before === e.after || (i > 0 && log[i - 1].after !== e.before)))
      )
        throw Error('Сумма платежей не совпадает с заявкой')

      if (
        (r.shippedOn && !posted(r)) ||
        (r.shippedOn === null && r.status === 'Отгружен') ||
        (r.shippedOn && r.status === 'Подтверждён')
      )
        throw Error('Проверьте дату отгрузки')

      if (
        sum(
          data.returns
            .filter((x) => x.orderId === r.id && x.resolution === 'Скидка')
            .map((x) => x.credit ?? 0),
        ) !== (r.adjustment ?? 0) ||
        (r.refunded ?? 0) !== cashRefund(r.id, data.returns) ||
        (r.refunded ?? 0) > r.total ||
        r.paid > r.total + (r.adjustment ?? 0) + 0.001 ||
        new Set(r.lines.map((l) => l.productId)).size !== r.lines.length
      )
        throw Error('Проверьте состав заказа')
      for (const l of r.lines) {
        const left = remaining(r.id, l, data.returns)
        if (
          l.qty % l.pack ||
          repriceLine(l, l.qty, l.discount).lineTotal !== l.lineTotal ||
          left.qty < 0 ||
          left.amount < 0
        )
          throw Error('Некорректная сумма или количество товара')
      }
    }
  }
  for (const doc of data.invoices)
    if (
      !clients.has(doc.clientId) ||
      doc.orderIds.some((id) => orders.get(id)?.clientId !== doc.clientId)
    )
      throw Error('Не найден заказ в накладной')
  if (data.orders.some((o) => o.transfers?.length)) {
    const expected = allocateCredits(data.orders)
    for (const [i, o] of data.orders.entries())
      if (JSON.stringify(o.transfers ?? []) !== JSON.stringify(expected[i].transfers ?? []))
        throw Error('Неверный зачёт по накладным')
  }
  return data
}
