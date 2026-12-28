import type { AnalyticsScope } from '@/types/AnalyticsScope'
import type { Report } from '@/types/Report'
import type { ReportRow } from '@/types/ReportRow'
import { docLink } from '@/entities/analytics/docLink'
import { groupRows } from '@/entities/analytics/groupRows'
import { inactiveSince } from '@/entities/clients/inactiveSince'
import { shipmentDay } from '@/entities/orders/shipmentDay'
import { sum } from '@/shared/lib/sum'
import { round } from '@/shared/lib/round'

import { within } from '@/shared/lib/within'
import { outstanding } from '@/entities/orders/outstanding'
import { income } from '@/entities/metrics/income'
import { money } from '@/shared/lib/money'
export function clientReport(s: AnalyticsScope, mode: string): Report {
  const detailed = mode === 'По клиентам'
  const idle = inactiveSince(s.orders, s.today, s.settings.inactivityDays ?? 30)
  const groups = groupRows(s.clients, (c) =>
    detailed
      ? c.id
      : mode === 'По районам'
        ? c.district || 'Без района'
        : mode === 'По типам точек'
          ? c.kind
          : c.localityType + ' ' + c.locality,
  )
  let first = 0,
    repeat = 0
  const buyers = s.salesByClient.size
  for (const clientId of s.salesByClient.keys()) {
    const history = s.shippedByClient.get(clientId) ?? []
    const old = history.some((o) => shipmentDay(o)! < s.period.from)
    if (!old) first++
    if (old || s.salesByClient.get(clientId)!.length > 1) repeat++
  }
  const rows: ReportRow[] = Array.from(groups, ([id, clients]) => {
    const c = clients[0]
    const sales = clients.flatMap((v) => s.salesByClient.get(v.id) ?? [])
    const returns = clients.flatMap((v) => s.returnsByClient.get(v.id) ?? [])
    const all = clients.flatMap((v) => s.shippedByClient.get(v.id) ?? [])
    const last =
      all
        .map((o) => shipmentDay(o)!)
        .sort()
        .at(-1) ?? ''
    const debt = sum(all.map((o) => Math.max(0, outstanding(o, s.returns))))
    const gross = sum(sales.map((o) => o.total)),
      events = clients.flatMap((c) => s.revenueByClient.get(c.id) ?? []),
      revenue = sum(events.map((e) => e.amount))
    const active = new Set(sales.map((o) => o.clientId)).size
    const links = [
      ...sales.map((o) => docLink(o)),
      ...events
        .filter((e) => !sales.includes(e.order))
        .map((e) => docLink(e.order, money(e.amount), e.reason)),
      ...returns.map((r) => docLink(r)),
      ...(!detailed
        ? clients.map((v) => ({
            label: v.name + ' · ' + v.outlet,
            href: '#/clients/' + v.id,
            value: v.locality,
          }))
        : []),
    ]
    const old = all.some((o) => shipmentDay(o)! < s.period.from)
    const group = detailed
      ? sales.length
        ? old
          ? 'Постоянные'
          : 'Первая покупка'
        : idle.has(c.id)
          ? 'Давно не покупали'
          : !last
            ? 'Ещё не покупали'
            : 'Без отгрузок за период'
      : undefined
    return {
      id,
      title: detailed ? c.name : id,
      note: detailed
        ? c.outlet + ' · ' + c.locality + ' · ' + group
        : 'Покупали ' + active + ' из ' + clients.length,
      href: detailed ? '#/clients/' + id : undefined,
      links,
      group,
      values: [
        revenue,
        sales.length,
        debt,
        gross,
        returns.length,
        sum(returns.map((r) => r.total)),
        sales.length ? round(gross / sales.length) : 0,
        last,
        active,
        income(revenue, s.settings.commission),
      ],
      bar: s.current.gross ? gross / s.current.gross : 0,
    }
  }).sort((a, b) => Number(b.values[0]) - Number(a.values[0]))
  return {
    title: mode,
    first: detailed ? 'Клиент' : 'Группа',
    rows,
    columns: [
      ['Выручка', 'rub'],
      ['Отгрузок'],
      ['Долг сейчас', 'rub'],
      ['Отгружено', 'rub'],
      ['Актов'],
      ['Возвращено', 'rub'],
      ['Ср. чек', 'rub'],
      ['Последняя покупка', 'date'],
      ['Покупателей'],
      ['Доход торгового', 'rub'],
    ],
    sumColumns: [0, 1, 2, 3, 4, 5, 8],
    explanation:
      'Продажи и акты относятся к выбранным датам. Долг и последняя покупка показаны за всю историю. Клиент может впервые купить и повторить заказ в одном периоде. Адреса и типы точек — из текущих карточек.',
    stats: [
      { label: 'Покупали', value: String(buyers), hint: 'В базе · ' + s.clients.length },
      {
        label: 'Впервые купили',
        value: String(first),
        hint: 'Новых карточек · ' + s.clients.filter((c) => within(c.created, s.period)).length,
      },
      {
        label: 'Покупали повторно',
        value: String(repeat),
        hint: buyers ? Math.round((repeat * 100) / buyers) + '% покупателей' : 'Включая прошлые покупки',
      },
      {
        label: 'Давно не покупали',
        value: String(idle.size),
        hint: 'Сейчас · от ' + (s.settings.inactivityDays ?? 30) + ' дн.',
      },
    ],
  }
}
