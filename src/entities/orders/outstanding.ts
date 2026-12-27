import type { Order } from '@/types/Order'
import type { ReturnRecord } from '@/types/ReturnRecord'
import { sum } from '@/shared/lib/sum'
import { round } from '@/shared/lib/round'
import { posted } from '@/entities/orders/posted'
export function outstanding(order: Order, returns: ReturnRecord[]) {
  if (!posted(order)) return 0
  return round(
    order.total -
      order.paid -
      sum(
        returns
          .filter((r) => !r.resolution || r.resolution === 'Возврат денег')
          .flatMap((r) => r.lines.filter((l) => l.sourceId === order.id).map((l) => l.lineTotal)),
      ),
  )
}
