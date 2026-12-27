import type { Order } from '@/types/Order'
import type { ReturnRecord } from '@/types/ReturnRecord'
import type { Client } from '@/types/Client'
import type { Period } from '@/types/Period'
import { sum } from '@/shared/lib/sum'
import { within } from '@/shared/lib/within'
import { outstanding } from '@/entities/orders/outstanding'
import { shiftDate } from '@/shared/lib/shiftDate'
import { posted } from '@/entities/orders/posted'
import { round } from '@/shared/lib/round'
export function metrics(
  orders: Order[],
  returns: ReturnRecord[],
  clients: Client[],
  period: Period,
  today: string,
) {
  const sales = orders.filter((o) => posted(o) && within(o.date, period)),
    refunds = returns.filter((r) => within(r.date, period))
  const revenue = sum(sales.map((o) => o.total)),
    count = sales.length,
    returned = sum(refunds.map((r) => r.total)),
    paid = sum(sales.map((o) => o.paid))
  const open = sales.filter((o) => outstanding(o, returns) > 0)
  const debt = sum(open.map((o) => outstanding(o, returns)))
  const overdue = sum(
    open.filter((o) => shiftDate(o.date, o.days) < today).map((o) => outstanding(o, returns)),
  )
  return {
    sales,
    refunds,
    count,
    revenue,
    refundCount: refunds.length,
    returned,
    avg: count ? round(revenue / count) : 0,
    paid,
    share: count ? Math.round(((count - open.length) * 100) / count) : 0,
    debt,
    overdue,
    growth: clients.filter((c) => within(c.created, period)).length,
  }
}
