import type { Order } from '@/types/Order'
import type { ReturnRecord } from '@/types/ReturnRecord'
import { makePeriod } from '@/shared/lib/makePeriod'
import { posted } from '@/entities/orders/posted'
import { isOpen } from '@/entities/orders/isOpen'
import { netRevenue } from '@/entities/metrics/netRevenue'
import { sum } from '@/shared/lib/sum'
export function monthProgress(
  orders: Order[],
  returns: ReturnRecord[],
  today: string,
  goal: number,
  deduct = false,
) {
  const period = makePeriod('Месяц', today)
  const { revenue } = netRevenue(orders, returns, period, deduct)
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
