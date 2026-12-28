import type { Order } from '@/types/Order'
import type { ReturnRecord } from '@/types/ReturnRecord'
import type { Client } from '@/types/Client'
import type { Period } from '@/types/Period'
import { sum } from '@/shared/lib/sum'
import { within } from '@/shared/lib/within'
import { payments } from './payments'
import { netRevenue } from './netRevenue'
import { shipmentDay } from '@/entities/orders/shipmentDay'
import { round } from '@/shared/lib/round'
export function metrics(
  orders: Order[],
  returns: ReturnRecord[],
  clients: Client[],
  period: Period,
  today: string,
  deduct = false,
) {
  const sales = orders.filter((o) => !!shipmentDay(o) && within(shipmentDay(o)!, period)),
    refunds = returns.filter((r) => within(r.date, period))
  const gross = sum(sales.map((o) => o.total)),
    cash = sum(
      refunds.filter((r) => (r.resolution ?? 'Возврат денег') === 'Возврат денег').map((r) => r.total),
    ),
    { revenue, entries } = netRevenue(orders, returns, period, deduct),
    count = sales.length,
    returned = sum(refunds.map((r) => r.total)),
    accounting = payments(sales, returns, today)
  const first = new Map<string, string>()
  for (const order of orders) {
    const stamp = shipmentDay(order)
    if (stamp && stamp < (first.get(order.clientId) ?? '9999-12-31')) first.set(order.clientId, stamp)
  }
  return {
    newBuyers: [...first.values()].filter((d) => within(d, period)).length,
    sales,
    gross,
    cash,
    refunds,
    count,
    revenue,
    entries,
    refundCount: refunds.length,
    returned,
    avg: count ? round(gross / count) : 0,
    ...accounting,
    growth: clients.filter((c) => within(c.created, period)).length,
  }
}
