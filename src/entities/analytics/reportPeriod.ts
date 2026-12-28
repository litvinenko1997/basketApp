import type { Period } from '@/types/Period'
import type { Data } from '@/types/Data'
import { makePeriod } from '@/shared/lib/makePeriod'
import { day } from '@/shared/lib/day'
import { shipmentDay } from '@/entities/orders/shipmentDay'
export function reportPeriod(filter: Period, data: Data): Period {
  const today = data.today,
    mode = filter.mode
  if (mode === 'Период') return filter
  if (mode === 'Год') return { mode, from: today.slice(0, 4) + '-01-01', to: today }
  if (mode === 'Квартал')
    return {
      mode,
      from:
        today.slice(0, 5) +
        String(Math.floor((Number(today.slice(5, 7)) - 1) / 3) * 3 + 1).padStart(2, '0') +
        '-01',
      to: today,
    }
  if (mode !== 'Всё время') return makePeriod(mode, today)
  let from = today,
    to = today
  const dates = [
    ...data.clients.flatMap((c) => [
      c.created,
      ...(c.activities ?? []).map((a) => day(0, new Date(a.at))),
    ]),
    ...data.orders.flatMap((o) => [
      o.createdOn ?? day(0, new Date(o.created)),
      o.date,
      shipmentDay(o) ?? '',
      ...(o.paymentChanges ?? []).map((e) => e.date),
    ]),
    ...data.returns.map((r) => r.date),
  ]
  for (const date of dates)
    if (date && /^\d{4}-/.test(date)) {
      if (date < from) from = date
      if (date > to) to = date
    }
  return { mode, from, to }
}
