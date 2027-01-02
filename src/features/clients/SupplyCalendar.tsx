import type { ClientPortalData } from '@/types/ClientDatabase'
import { nextDeliveryDay, DEFAULT_DELIVERY_DAYS } from '@/shared/lib/deliverySchedule'
import { useState } from 'react'
import type { Order } from '@/types/Order'
import type { ClientOrderRequest } from '@/types/ClientOrderRequest'
import { shortDate } from '@/shared/lib/shortDate'
import { day } from '@/shared/lib/day'
import { shiftDate } from '@/shared/lib/shiftDate'
import { shipmentDay } from '@/entities/orders/shipmentDay'
export function SupplyCalendar({
  orders,
  requests,
  schedule,
  days,
}: {
  orders: Order[]
  requests: ClientOrderRequest[]
  schedule?: ClientPortalData['schedule']
  days?: number[]
}) {
  const [month, set] = useState(day().slice(0, 7))
  const entries = orders
    .filter((o) => o.status !== 'Отменён')
    .map((o) => ({
      date: shipmentDay(o) ?? o.date,
      label: '№ ' + o.number + ' · ' + (shipmentDay(o) ? 'Доставлено' : o.status),
    }))
  for (const r of requests)
    if (!orders.some((o) => o.id === r.id))
      entries.push({ date: r.deliveryDate, label: 'На рассмотрении' })
  for (const s of schedule ?? []) {
    const valid = (days ?? DEFAULT_DELIVERY_DAYS).filter((d) => !s.weekdays || (d !== 0 && d !== 6))
    if (!valid.length) continue
    let d = s.lastDate
    for (let i = 0; i < 730 && d < s.until && d.slice(0, 7) <= month; i++) {
      d = nextDeliveryDay(shiftDate(d, s.step), valid)
      if (d >= day() && d <= s.until) entries.push({ date: d, label: 'Повтор · прогноз' })
    }
  }
  const rows = entries
    .filter((e) => e.date.startsWith(month))
    .sort((a, b) => a.date.localeCompare(b.date))
  return (
    <details className="panel">
      <summary>Календарь поставок</summary>
      <div className="stack">
        <input
          type="month"
          aria-label="Месяц поставок"
          value={month}
          onChange={(e) => set(e.target.value)}
        />
        {rows.map((r, i) => (
          <small key={i}>
            {shortDate(r.date)} · {r.label}
          </small>
        ))}
        {!rows.length && <small>Поставок за месяц нет</small>}
      </div>
    </details>
  )
}
