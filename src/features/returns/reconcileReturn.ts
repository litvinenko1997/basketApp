import type { ReturnRecord } from '@/types/ReturnRecord'
import type { Order } from '@/types/Order'
import { sum } from '@/shared/lib/sum'
import { cashRefund } from '@/entities/orders/cashRefund'
import { shipmentDay } from '@/entities/orders/shipmentDay'
import { prepareDocuments } from '@/features/orders/prepareDocuments'
export async function reconcileReturn(
  orders: Order[],
  records: ReturnRecord[],
  ids: Set<string | undefined>,
) {
  const revised = orders
    .filter((o) => ids.has(o.id))
    .map((before) => {
      const adjustment = sum(
        records
          .filter((r) => r.orderId === before.id && r.resolution === 'Скидка')
          .map((r) => r.credit ?? 0),
      )
      const total = sum([...before.lines.map((l) => l.lineTotal), -adjustment])
      const refunded = cashRefund(before.id, records)
      if (total < refunded) throw Error('Скидки и денежные возвраты выше стоимости накладной')
      return { ...before, shippedOn: shipmentDay(before), adjustment, total, refunded }
    })
  return prepareDocuments(orders, revised, records)
}
