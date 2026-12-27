import type { Order } from '@/types/Order'
import { day } from '@/shared/lib/day'
export function editable(order: Order, today = day()) {
  return order.status !== 'Отменён' && (order.createdOn ?? day(0, new Date(order.created))) === today
}
