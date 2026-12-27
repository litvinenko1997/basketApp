import type { Order } from '@/types/Order'
import { posted } from '@/entities/orders/posted'
import { isOpen } from '@/entities/orders/isOpen'
export function overdueDelivery(order: Order, today: string) {
  return order.date < today && posted(order) && isOpen(order)
}
