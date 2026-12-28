import type { AnalyticsScope } from '@/types/AnalyticsScope'
import type { Report } from '@/types/Report'
import type { ReportRow } from '@/types/ReportRow'
import { shipmentDay } from '@/entities/orders/shipmentDay'
import { periodBins } from '@/entities/analytics/periodBins'
import { sum } from '@/shared/lib/sum'
import { round } from '@/shared/lib/round'
import { money } from '@/shared/lib/money'
import { netRevenue } from '@/entities/metrics/netRevenue'
import { orderDiscount } from '@/entities/analytics/orderDiscount'
import { docLink } from '@/entities/analytics/docLink'
import { trendChange } from '@/entities/analytics/trendChange'
import { within } from '@/shared/lib/within'
export function overviewReport(s: AnalyticsScope): Report {
  const { bins, kind } = periodBins(s.period)
  const { sales, refunds, current: m, prior: b, payments, settings } = s
  const rate = settings.commission ?? 0
  const rows: ReportRow[] = bins.map((bin) => {
    const range = { from: bin.id, to: bin.to, mode: '' }
    const delivered = sales.filter((o) => within(shipmentDay(o)!, range)),
      acts = refunds.filter((r) => within(r.date, range)),
      received = payments.filter((p) => within(p.date, range))
    const gross = sum(delivered.map((o) => o.total)),
      { cash, revenue } = netRevenue(gross, acts)
    const links = [
      ...delivered.map((o) => docLink(o)),
      ...acts.map((r) => docLink(r, money(r.total), r.resolution ?? 'Возврат денег')),
      ...received.map((p) => ({
        label: 'Оплата · ' + p.order.buyer.name + ' · № ' + p.order.number,
        href: '#/orders/' + p.order.id,
        value: money(p.amount),
      })),
    ]
    return {
      id: bin.id,
      title: bin.label,
      note: links.length ? 'Документов и операций · ' + links.length : 'Нет операций',
      values: [
        revenue,
        gross,
        delivered.length,
        sum(received.map((p) => p.amount)),
        sum(delivered.map(orderDiscount)),
        cash,
        sum(acts.map((r) => r.total)),
        round((revenue * rate) / 100),
      ],
      links,
    }
  })
  const paid = sum(payments.map((p) => p.amount)),
    oldPaid = s.previous
      ? sum(s.changes.filter((e) => within(e.date, s.previous!)).map((e) => e.amount))
      : 0
  const discounts = sum(sales.map(orderDiscount))
  const buyers = new Set(sales.map((o) => o.clientId)).size
  return {
    title: 'Динамика · ' + kind.toLowerCase(),
    first: 'Период',
    explanation:
      'Выручка = фактические отгрузки после всех скидок минус денежные возвраты по дате акта. Обмен не вычитается. Доход рассчитан по текущей ставке. Поступления учитывают предоплаты и корректировки с известной датой.',
    columns: [
      ['Выручка', 'rub'],
      ['Отгружено', 'rub'],
      ['Заявок'],
      ['Поступления', 'rub'],
      ['Скидки', 'rub'],
      ['Возврат денег', 'rub'],
      ['Все акты', 'rub'],
      ['Доход', 'rub'],
    ],
    rows,
    trend: [0, 1, 2, 3, 6],
    sumColumns: [0, 1, 2, 3, 4, 5, 6],
    stats: [
      {
        label: 'Выручка',
        value: money(m.revenue),
        hint: b ? 'Было ' + money(b.revenue) : 'За весь период',
        trend: b ? trendChange(m.revenue, b.revenue) : undefined,
      },
      {
        label: 'Отгрузки',
        value: String(m.count),
        hint: 'На ' + money(m.gross),
        trend: b ? trendChange(m.count, b.count) : undefined,
      },
      {
        label: 'Средний чек',
        value: money(m.avg),
        hint: 'Покупателей · ' + buyers,
        trend: b ? trendChange(m.avg, b.avg) : undefined,
      },
      {
        label: 'Доход торгового',
        value: money(round((m.revenue * rate) / 100)),
        hint: rate ? rate.toLocaleString('ru-RU') + '% от выручки' : 'Задайте % в профиле',
      },
      {
        label: 'Поступления',
        value: money(paid),
        hint: 'Операций · ' + payments.length,
        trend: b ? trendChange(paid, oldPaid) : undefined,
      },
      { label: 'Долг по отгрузкам', value: money(m.debt), hint: 'Просрочено ' + money(m.overdue) },
      {
        label: 'Все скидки',
        value: money(discounts),
        hint: 'В т. ч. по актам ' + money(sum(sales.map((o) => o.adjustment ?? 0))),
      },
      {
        label: 'Возвраты · ' + m.refundCount,
        value: money(m.returned),
        hint: 'Деньгами ' + money(m.cash),
      },
    ],
  }
}
