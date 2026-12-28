import type { Order } from '@/types/Order'
import type { Status } from '@/types/Status'
import { shipmentDay } from '@/entities/orders/shipmentDay'
import { balance } from './balance'
import { transferred } from './transferred'
export function settleStatus(order: Order): Status {
  if (order.status === 'Отменён' || order.status === 'Черновик') return order.status
  if (balance(order) <= 0) return 'Оплачен'
  if (order.paid > 0 || transferred(order) > 0) return 'Частично оплачен'
  return shipmentDay(order) ? 'Отгружен' : 'Подтверждён'
}
