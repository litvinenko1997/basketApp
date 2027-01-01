import type { Order } from '@/types/Order'
import { settleStatus } from '@/entities/orders/settleStatus'
import { clientOrderDisplayStatus } from '@/shared/lib/clientOrderDisplayStatus'

export function orderCardStatus(order: Order) {
  const status = settleStatus(order)
  if (status === 'Оплачен') return 'Оплачена'
  if (status === 'Частично оплачен') return 'Частично оплачена'
  if (status === 'Отгружен') return 'Не оплачена'
  return clientOrderDisplayStatus(status, order.date)
}
