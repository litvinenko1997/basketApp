import type { Order } from '@/types/Order'
import type { ReturnRecord } from '@/types/ReturnRecord'
import { remaining } from '@/entities/orders/remaining'
export function checkReturnedLines(order: Order, records: ReturnRecord[]) {
  for (const r of records)
    for (const l of r.lines) {
      if (l.sourceId !== order.id) continue
      const next = order.lines.find((i) => i.productId === l.productId)
      const left = next ? remaining(order.id, next, records) : undefined
      if (
        !next ||
        !left ||
        order.status === 'Отменён' ||
        order.clientId !== r.clientId ||
        next.discount !== l.discount ||
        left.qty < 0 ||
        left.amount < 0 ||
        next.sku !== l.sku ||
        next.unit !== l.unit ||
        next.priceAtOrder !== l.priceAtOrder
      )
        throw Error('Сначала исправьте связанный акт возврата № ' + r.number)
    }
}
