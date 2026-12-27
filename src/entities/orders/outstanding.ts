import type { Order } from '@/types/Order'
import type { ReturnRecord } from '@/types/ReturnRecord'
import { cashRefund } from './cashRefund'
import { round } from '@/shared/lib/round'
import { posted } from '@/entities/orders/posted'
export function outstanding(order: Order, returns: ReturnRecord[]) {
  if (!posted(order)) return 0
  return round(order.total - order.paid - cashRefund(order.id, returns))
}
