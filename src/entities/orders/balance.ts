import type { Order } from '@/types/Order'
import { transferred } from '@/entities/orders/transferred'
import { sum } from '@/shared/lib/sum'
export function balance(order: Order) {
  return sum([
    order.total,
    -(order.refunded ?? 0),
    -(order.returnCredit ?? 0),
    -order.paid,
    -transferred(order),
  ])
}
