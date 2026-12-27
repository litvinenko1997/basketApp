import type { Order } from '@/types/Order'
import type { Status } from '@/types/Status'
import { shipmentDay } from '@/entities/orders/shipmentDay'
import { sum } from '@/shared/lib/sum'
export function settleStatus(order: Order): Status {
  if (order.status === 'Отменён' || order.status === 'Черновик') return order.status
  if (order.paid >= sum([order.total, -(order.refunded ?? 0)])) return 'Оплачен'
  if (order.paid > 0) return 'Частично оплачен'
  return shipmentDay(order) ? 'Отгружен' : 'Подтверждён'
}
