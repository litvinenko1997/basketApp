import type { Order } from '@/types/Order'
import { sum } from '@/shared/lib/sum'
export function transferred(order: Order) {
  return sum((order.transfers ?? []).map((t) => t.amount))
}
