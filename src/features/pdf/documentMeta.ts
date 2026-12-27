import { shipmentDay } from '@/entities/orders/shipmentDay'
import type { Invoice } from '@/types/Invoice'
import type { Order } from '@/types/Order'
import type { ReturnRecord } from '@/types/ReturnRecord'
export function documentMeta(entry: Order | ReturnRecord): Invoice {
  return {
    id: entry.id,
    number: entry.number,
    kind: 'status' in entry ? 'order' : 'return',
    date: 'status' in entry ? (shipmentDay(entry) ?? entry.date) : entry.date,
    clientId: entry.clientId,
    customer: entry.buyer.name,
    total: entry.total,
    status: 'status' in entry ? entry.status : 'Возврат',
    orderIds: 'status' in entry ? [entry.id] : [...new Set(entry.lines.map((l) => l.sourceId!))],
  }
}
