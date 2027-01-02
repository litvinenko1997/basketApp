import { useData } from '@/shared/db/useData'
import { useState } from 'react'
import { shipmentDay } from '@/entities/orders/shipmentDay'
import { income } from '@/entities/metrics/income'
import { netRevenue } from '@/entities/metrics/netRevenue'
import { shortDate } from '@/shared/lib/shortDate'
import { makePeriod } from '@/shared/lib/makePeriod'
import { money } from '@/shared/lib/money'
import { shiftDate } from '@/shared/lib/shiftDate'
import { visitPlans } from '@/features/orders/visitPlans'
import { deliveryDestination } from '@/entities/orders/deliveryDestination'
export function Opportunities() {
  const { orders, clients, settings, today, returns, products } = useData()
  const [open, set] = useState(false),
    [rate, enter] = useState('')
  const period = makePeriod('30 дней', today)
  const sales = open ? orders.filter((o) => shipmentDay(o)) : [],
    month = sales.filter((o) => shipmentDay(o)! >= period.from && shipmentDay(o)! <= today)
  const reasons = new Map<string, number>(),
    popular = new Map<string, number>()
  if (open)
    for (const r of returns.filter((r) => r.date >= period.from && r.date <= today))
      for (const l of r.lines) {
        const label = l.name + ' · ' + r.reason + ' · ' + r.buyer.name
        reasons.set(label, (reasons.get(label) ?? 0) + l.qty)
      }
  for (const o of month)
    for (const l of o.lines) popular.set(l.productId, (popular.get(l.productId) ?? 0) + l.qty)
  const top = Array.from(popular)
    .sort((a, b) => b[1] - a[1])
    .map(([id]) => products.find((p) => p.id === id && p.active))
  const rows = open
    ? clients
        .flatMap((c) => {
          const history = sales.filter((o) => o.clientId === c.id)
          if (!history.length) return []
          const dates = [...new Set(history.map((o) => shipmentDay(o)!))].sort().reverse()
          const gaps = dates
            .slice(1, 8)
            .map((d, i) => (Date.parse(dates[i]) - Date.parse(d)) / 86400000)
            .sort((a, b) => a - b)
          const forecast = gaps.length ? shiftDate(dates[0], gaps[Math.floor(gaps.length / 2)]) : ''
          const sold = netRevenue(
            history,
            returns.filter((r) => r.clientId === c.id),
            period,
            true,
          ).revenue
          let expenses = 0,
            km = 0,
            segments = 0
          for (const d of dates.filter((d) => d >= period.from && d <= today)) {
            const daily = month.filter((o) => shipmentDay(o) === d)
            const route = visitPlans(d)
            for (const key of new Set(
              daily.filter((o) => o.clientId === c.id).map((o) => deliveryDestination(o, c).gps),
            )) {
              const i = route.indexOf(key)
              if (i < 1) continue
              const [x, y] = key.split(',').map(Number),
                [a, b] = route[i - 1].split(',').map(Number)
              km += 111.2 * Math.hypot(x - a, (y - b) * Math.cos((x * Math.PI) / 180))
              segments++
            }
          }
          for (const [d, t] of Object.entries(settings.trips ?? {})) {
            if (d < period.from || d > today) continue
            const ids = new Set(month.filter((o) => shipmentDay(o) === d).map((o) => o.clientId))
            for (const cost of t.expenses)
              expenses +=
                cost.clientId === c.id
                  ? cost.amount
                  : !cost.clientId && ids.has(c.id)
                    ? cost.amount / ids.size
                    : 0
          }
          const recommend = top
            .filter(
              (p) =>
                p &&
                !(c.excludedSuggestionProductIds ?? []).includes(p.id) &&
                !history.some((o) => o.lines.some((l) => l.productId === p.id)) &&
                ((!c.portalCatalogProductIds && !c.portalCatalogCategories) ||
                  c.portalCatalogProductIds?.includes(p.id) ||
                  c.portalCatalogCategories?.includes(p.category)),
            )
            .slice(0, 3)
            .map((p) => p?.name)
          return [
            {
              c,
              forecast,
              km,
              segments,
              recommend,
              sold,
              expenses,
              net: income(sold, settings.commission) - expenses - km * Math.max(0, Number(rate)),
              last: dates[0],
            },
          ]
        })
        .sort((a, b) => (a.forecast || '9999').localeCompare(b.forecast || '9999'))
    : []
  return (
    <details className="panel" onToggle={(e) => set(e.currentTarget.open)}>
      <summary>Прогноз заказов и доход по точкам</summary>
      <div className="stack">
        <small>
          Последние 30 дней. Комиссия с продаж с учётом возвратов минус прямые расходы и доля общих
          расходов поровну между получателями за день. Прогноз по медиане интервалов между поставками.
        </small>
        <label>
          Дополнительная оценка за км, ₽
          <input
            type="number"
            step=".01"
            min="0"
            placeholder="0"
            value={rate}
            onChange={(e) => enter(e.target.value)}
          />
        </label>
        <small>
          Только отрезки между соседними точками по сохранённому плану, по прямой. Оставьте 0, если
          топливо уже учтено.
        </small>
        {rows.map((r) => (
          <a className="stack panel" key={r.c.id} href={'#/clients/' + r.c.id}>
            <b>
              {r.c.name} · {money(r.net)}
            </b>
            <small>
              Поставка {shortDate(r.last)} ·{' '}
              {r.forecast
                ? (r.forecast <= today ? 'Пора связаться · ' : 'Прогноз · ') + shortDate(r.forecast)
                : 'Мало данных для прогноза'}
            </small>
            <small>
              Продажи {money(r.sold)} · Расходы {money(r.expenses)} ·{' '}
              {r.segments ? r.km.toFixed(1) + ' км' : 'Нет отрезков'}
            </small>
            {!!r.recommend.length && <small>Предложить · {r.recommend.join(', ')}</small>}
          </a>
        ))}
        <h3>Возвраты по товарам, причинам и клиентам</h3>
        {!reasons.size && <small>Нет возвратов за период</small>}
        {Array.from(reasons)
          .sort((a, b) => b[1] - a[1])
          .map(([title, count]) => (
            <small key={title}>
              {title} · {count}
            </small>
          ))}
      </div>
    </details>
  )
}
