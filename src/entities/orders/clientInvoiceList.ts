import type { Order } from '@/types/Order'
import type { ReturnRecord } from '@/types/ReturnRecord'
import type { Period } from '@/types/Period'
import { shipmentDay } from '@/entities/orders/shipmentDay'
import { outstanding } from '@/entities/orders/outstanding'
import { posted } from '@/entities/orders/posted'
import { within } from '@/shared/lib/within'

export type ClientInvoiceFilter = 'Все' | 'Оплаченные' | 'К оплате' | 'Отменённые'

export function clientInvoiceList(
  orders: Order[],
  returns: ReturnRecord[],
  clientId: string,
  period: Period,
  filter: ClientInvoiceFilter,
) {
  return orders
    .filter((order) => {
      if (order.clientId !== clientId || order.invoiceDeleted) return false
      const date = shipmentDay(order) ?? (order.status === 'Отменён' ? order.date : null)
      if (!date || !within(date, period)) return false
      if (filter === 'Все') return true
      if (filter === 'Отменённые') return order.status === 'Отменён'
      if (!posted(order)) return false
      const balance = outstanding(order, returns)
      return filter === 'Оплаченные' ? balance <= 0 : balance > 0
    })
    .sort(
      (a, b) =>
        (shipmentDay(b) ?? (b.status === 'Отменён' ? b.date : '')).localeCompare(
          shipmentDay(a) ?? (a.status === 'Отменён' ? a.date : ''),
        ) || b.created.localeCompare(a.created),
    )
}
