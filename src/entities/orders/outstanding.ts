import type { Order } from '@/types/Order'
import type { ReturnRecord } from '@/types/ReturnRecord'
import { cashRefund } from '@/entities/orders/cashRefund'
import { posted } from '@/entities/orders/posted'
import { balance } from '@/entities/orders/balance'
import { returnSettlementAmount } from '@/entities/returns/returnSettlementAmount'
import { sum } from '@/shared/lib/sum'
export function outstanding(order: Order, returns: ReturnRecord[]) {
  if (!posted(order)) return 0
  const returnCredit =
    order.returnCredit ??
    sum(
      returns
        .filter((record) => record.settlementOrderId === order.id)
        .map((record) => returnSettlementAmount(record, order)),
    )
  return balance({
    ...order,
    refunded: order.refunded ?? cashRefund(order.id, returns),
    returnCredit,
  })
}
