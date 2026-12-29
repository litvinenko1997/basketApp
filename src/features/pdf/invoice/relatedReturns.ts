import type { Order } from '@/types/Order'
import type { ReturnRecord } from '@/types/ReturnRecord'
import { db } from '@/shared/db/db'

export async function relatedReturns(orders: Order[], supplied?: ReturnRecord[]) {
  if (!orders.length) return []
  const records =
    supplied ??
    (await db.returns.where('clientId').equals(orders[0].clientId).toArray())
  const ids = new Set(orders.map((order) => order.id))
  const included = new Set(orders.flatMap((order) => order.includedReturnIds ?? []))
  return records.filter(
    (record) =>
      (record.settlementOrderId && ids.has(record.settlementOrderId)) ||
      (!record.settlementOrderId && record.orderId && ids.has(record.orderId)) ||
      included.has(record.id),
  )
}
