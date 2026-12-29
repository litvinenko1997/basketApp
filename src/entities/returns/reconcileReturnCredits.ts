import type { Order } from '@/types/Order'
import type { ReturnRecord } from '@/types/ReturnRecord'
import { cashRefund } from '@/entities/orders/cashRefund'
import { returnSettlementAmount } from './returnSettlementAmount'
import { sum } from '@/shared/lib/sum'

export function reconcileReturnCredits(orders: Order[], records: ReturnRecord[]) {
  return orders.map((order) => {
    const legacy = records.filter(
      (record) =>
        record.orderId === order.id &&
        !record.settlementOrderId &&
        (record.deliveryMode === undefined ||
          (record.deliveryMode === 'delivered' && !record.deliveredOn)),
    )
    const adjustment = sum(
      legacy.filter((record) => record.resolution === 'Скидка').map((record) => record.credit ?? 0),
    )
    const total = sum([...order.lines.map((line) => line.lineTotal), -adjustment])
    const refunded = cashRefund(order.id, records)
    if (total < refunded) throw Error('Скидки и денежные возвраты выше стоимости накладной')
    const returnCredit = sum(
      records
        .filter((record) => record.settlementOrderId === order.id)
        .map((record) => returnSettlementAmount(record, order)),
    )
    return { ...order, adjustment, total, refunded, returnCredit }
  })
}
