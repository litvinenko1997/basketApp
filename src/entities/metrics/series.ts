import type { Period } from '@/types/Period'
import type { Order } from '@/types/Order'
import type { ReturnRecord } from '@/types/ReturnRecord'
import { shiftDate } from '@/shared/lib/shiftDate'
import { shortDate } from '@/shared/lib/shortDate'
import { sum } from '@/shared/lib/sum'
export function series(period: Period, sales: Order[], returns: ReturnRecord[]) {
  const n = Math.round((Date.parse(period.to) - Date.parse(period.from)) / 86400000) + 1
  const step = Math.max(1, Math.ceil(n / 90))
  return Array.from({ length: Math.ceil(n / step) }, (_, i) => {
    const from = shiftDate(period.from, step * i),
      to = shiftDate(period.from, Math.min(n - 1, step * (i + 1) - 1))
    const orders = sales.filter((o) => o.date >= from && o.date <= to)
    const revenue = sum(orders.map((o) => o.total))
    return {
      label: shortDate(from, false) + (from === to ? '' : ' – ' + shortDate(to, false)),
      sales: revenue,
      returns: sum(returns.filter((r) => r.date >= from && r.date <= to).map((r) => r.total)),
      count: orders.length,
      avg: revenue / (orders.length || 1),
    }
  })
}
