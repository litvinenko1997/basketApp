import type { ReturnRecord } from '@/types/ReturnRecord'
import type { Order } from '@/types/Order'
import { prepareDocuments } from '@/features/orders/prepareDocuments'
export async function reconcileReturn(
  orders: Order[],
  records: ReturnRecord[],
  ids: Set<string | undefined>,
) {
  const revised = orders.filter((order) => ids.has(order.id))
  return prepareDocuments(orders, revised, records)
}
