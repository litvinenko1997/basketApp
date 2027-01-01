import type { Order } from '@/types/Order'
import type { ReturnRecord } from '@/types/ReturnRecord'
import { outstanding } from '@/entities/orders/outstanding'
import { shipmentDay } from '@/entities/orders/shipmentDay'
import { sum } from '@/shared/lib/sum'

export function priorClientDebt(order: Order, orders: Order[], returns: ReturnRecord[]) {
  return sum(
    orders.flatMap((candidate) => {
      const shipped = shipmentDay(candidate)
      return candidate.id !== order.id &&
        candidate.clientId === order.clientId &&
        shipped &&
        shipped <= order.date
        ? [Math.max(0, outstanding(candidate, returns))]
        : []
    }),
  )
}
