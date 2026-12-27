import type { Order } from '@/types/Order'
import { shipmentDay } from '@/entities/orders/shipmentDay'
export function isOpen(order: Order) {
  return order.status !== 'Отменён' && !shipmentDay(order)
}
