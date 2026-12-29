import type { Order } from '@/types/Order'
import type { ReturnRecord } from '@/types/ReturnRecord'
import { round } from '@/shared/lib/round'
import { sum } from '@/shared/lib/sum'

export function returnSettlementAmount(record: ReturnRecord, order: Pick<Order, 'lines'>) {
  if (record.resolution === 'Скидка') {
    if (record.discountRate !== undefined)
      return round(
        (sum(order.lines.map((line) => line.lineTotal)) * record.discountRate) / 100,
      )
    return record.credit ?? 0
  }
  return record.total
}
