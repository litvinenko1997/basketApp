import type { Order } from '@/types/Order'
import type { ReturnRecord } from '@/types/ReturnRecord'
import { makePeriod } from '@/shared/lib/makePeriod'
import { shipmentDay } from '@/entities/orders/shipmentDay'
import { posted } from '@/entities/orders/posted'
import { isOpen } from '@/entities/orders/isOpen'
import { within } from '@/shared/lib/within'
import { netRevenue } from '@/entities/metrics/netRevenue'
import { sum } from '@/shared/lib/sum'
export function monthProgress(orders: Order[], returns: ReturnRecord[], today: string, goal: number) {
  const period = makePeriod('Месяц', today)
  const gross = sum(
    orders.filter((o) => shipmentDay(o) && within(shipmentDay(o)!, period)).map((o) => o.total),
  )
  const { revenue } = netRevenue(
    gross,
    returns.filter((r) => within(r.date, period)),
  )
  const scheduled = sum(
    orders
      .filter(
        (o) => posted(o) && isOpen(o) && o.date >= today && o.date.slice(0, 7) === today.slice(0, 7),
      )
      .map((o) => o.total),
  )
  const forecast = sum([revenue, scheduled])
  const left = Math.max(0, sum([goal, -revenue]))
  const percent = goal ? Math.round((revenue * 1000) / goal) / 10 : 0
  return { revenue, scheduled, forecast, left, percent }
}
