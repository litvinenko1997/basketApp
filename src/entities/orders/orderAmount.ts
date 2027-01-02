import type { Order } from '@/types/Order'
import { round } from '@/shared/lib/round'
export function orderAmount(o: Pick<Order, 'total' | 'returnCredit'>) {
  return Math.max(0, round(o.total - (o.returnCredit ?? 0)))
}
