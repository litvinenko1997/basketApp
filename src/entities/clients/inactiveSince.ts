import type { Order } from '@/types/Order'
import { shipmentDay } from '@/entities/orders/shipmentDay'
import { posted } from '@/entities/orders/posted'
import { isOpen } from '@/entities/orders/isOpen'
import { shiftDate } from '@/shared/lib/shiftDate'
export function inactiveSince(orders: Order[], today: string, days: number) {
  const last = new Map<string, string>(),
    active = new Set<string>()
  const cutoff = shiftDate(today, -days)
  for (const o of orders) {
    if (!posted(o)) continue
    if (isOpen(o)) active.add(o.clientId)
    const date = shipmentDay(o)
    if (date && date > (last.get(o.clientId) ?? '')) last.set(o.clientId, date)
  }
  for (const [client, date] of last) if (active.has(client) || date > cutoff) last.delete(client)
  return last
}
