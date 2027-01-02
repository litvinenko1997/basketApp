import type { Order } from '@/types/Order'
import { shipmentDay } from '@/entities/orders/shipmentDay'
import { posted } from '@/entities/orders/posted'
// Старые оплаты без записи в журнале относятся к дате отгрузки.
export function collections(orders: Order[], from: string, to = from) {
  const rows: (NonNullable<Order['paymentChanges']>[number] & { order: Order; undated?: boolean })[] = []
  for (const order of orders) {
    if (!posted(order)) continue
    const changes = order.paymentChanges ?? []
    const initial = changes[0]?.before ?? order.paid
    const date = shipmentDay(order)
    if (initial && date && date >= from && date <= to)
      rows.push({ order, undated: true, date, at: order.created, before: 0, after: initial })
    for (const entry of changes)
      if (entry.date >= from && entry.date <= to) rows.push({ ...entry, order })
  }
  return rows
}
