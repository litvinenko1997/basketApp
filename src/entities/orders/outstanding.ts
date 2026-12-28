import type { Order } from '@/types/Order'
import type { ReturnRecord } from '@/types/ReturnRecord'
import { cashRefund } from '@/entities/orders/cashRefund'
import { posted } from '@/entities/orders/posted'
import { balance } from '@/entities/orders/balance'
export function outstanding(order: Order, returns: ReturnRecord[]) {
  if (!posted(order)) return 0
  return balance(
    order.refunded === undefined ? { ...order, refunded: cashRefund(order.id, returns) } : order,
  )
}
