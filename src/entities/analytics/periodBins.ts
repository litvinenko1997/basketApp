import type { Period } from '@/types/Period'
import { calendarDays } from '@/entities/analytics/calendarDays'
import { shiftDate } from '@/shared/lib/shiftDate'
import { shortDate } from '@/shared/lib/shortDate'
export function periodBins(p: Period) {
  const n = calendarDays(p.from, p.to) + 1
  const kind =
    n <= 31 ? 'Дни' : n <= 155 ? 'Недели' : n <= 765 ? 'Месяцы' : n <= 7305 ? 'Годы' : 'Интервалы'
  const bins = []
  for (let date = p.from; date <= p.to;) {
    const y = Number(date.slice(0, 4)),
      m = Number(date.slice(5, 7))
    let end = date
    if (kind === 'Недели' || kind === 'Интервалы')
      end = shiftDate(
        date,
        Math.min(calendarDays(date, p.to), kind === 'Недели' ? 6 : Math.ceil(n / 24) - 1),
      )
    if (kind === 'Месяцы')
      end =
        date.slice(0, 8) +
        String(new Date(Date.UTC(y < 100 ? y + 400 : y, m, 0)).getUTCDate()).padStart(2, '0')
    if (kind === 'Годы') end = date.slice(0, 4) + '-12-31'
    if (end > p.to) end = p.to
    const label = date === end ? shortDate(date) : shortDate(date) + ' – ' + shortDate(end)
    bins.push({ id: date, to: end, label })
    if (end === p.to) break
    date = shiftDate(end, 1)
  }
  return { kind, bins }
}
