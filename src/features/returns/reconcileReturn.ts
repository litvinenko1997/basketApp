import type { ReturnRecord } from '@/types/ReturnRecord'
import type { Order } from '@/types/Order'
import { sum } from '@/shared/lib/sum'
import { cashRefund } from '@/entities/orders/cashRefund'
import { createDocument } from '@/features/pdf/createDocument'
import { settleStatus } from '@/entities/orders/settleStatus'
import { shipmentDay } from '@/entities/orders/shipmentDay'
export async function reconcileReturn(orders: Order[], records: ReturnRecord[]) {
  const changes = []
  for (const before of orders) {
    const adjustment = sum(
      records
        .filter((r) => r.orderId === before.id && r.resolution === 'Скидка')
        .map((r) => r.credit ?? 0),
    )
    const total = sum([...before.lines.map((l) => l.lineTotal), -adjustment])
    const refunded = cashRefund(before.id, records)
    if (total < refunded) throw Error('Скидки и денежные возвраты выше стоимости накладной')
    const after: Order = { ...before, shippedOn: shipmentDay(before), adjustment, total, refunded }
    after.status = settleStatus(after)
    changes.push({ before, after, invoice: await createDocument(after) })
  }
  return changes
}
