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
) {
  const sales = orders.filter((o) => !!shipmentDay(o) && within(shipmentDay(o)!, period)),
    refunds = returns.filter((r) => within(r.date, period))
  const gross = sum(sales.map((o) => o.total)),
    { cash, revenue } = netRevenue(gross, refunds),
    count = sales.length,
    returned = sum(refunds.map((r) => r.total)),
    accounting = payments(sales, returns, today)
  return {
    sales,
    gross,
    cash,
    refunds,
    count,
    revenue,
    refundCount: refunds.length,
    returned,
    avg: count ? round(gross / count) : 0,
    ...accounting,
    growth: clients.filter((c) => within(c.created, period)).length,
  }
}
