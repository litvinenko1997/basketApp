import type { Order } from '@/types/Order'
import { posted } from '@/entities/orders/posted'
export function shipmentDay(order: Order) {
  if (!posted(order)) return null
  // До разделения оплаты и отгрузки в базе сохранялся один общий статус.
  if (order.shippedOn === undefined) return order.status === 'Подтверждён' ? null : order.date
  return order.shippedOn
}
