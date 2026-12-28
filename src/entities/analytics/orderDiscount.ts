import type { Order } from '@/types/Order'
import { sum } from '@/shared/lib/sum'
import { round } from '@/shared/lib/round'
export function orderDiscount(order: Order) {
  return sum([...order.lines.map((l) => round(l.priceAtOrder * l.qty)), -order.total])
}
