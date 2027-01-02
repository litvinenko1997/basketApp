import { orderAmount } from '@/entities/orders/orderAmount'
import type { AnalyticsScope } from '@/types/AnalyticsScope'
import type { Report } from '@/types/Report'
import type { ReportRow } from '@/types/ReportRow'
import { shipmentDay } from '@/entities/orders/shipmentDay'
import { periodBins } from '@/entities/analytics/periodBins'
import { sum } from '@/shared/lib/sum'
import { money } from '@/shared/lib/money'
import { income } from '@/entities/metrics/income'
import { orderDiscount } from '@/entities/analytics/orderDiscount'
import { docLink } from '@/entities/analytics/docLink'
import { trendChange } from '@/entities/analytics/trendChange'
import { within } from '@/shared/lib/within'
import { day } from '@/shared/lib/day'
import { isOpen } from '@/entities/orders/isOpen'
import { posted } from '@/entities/orders/posted'
import { productShares } from '@/entities/analytics/productShares'
import { reportReturnAmount } from '@/entities/analytics/reportReturnAmount'
import { stockReport } from '@/entities/analytics/stockReport'
export function overviewReport(s: AnalyticsScope): Report {
  const { bins, kind } = periodBins(s.period)
  const { sales, refunds, current: m, prior: b, payments, settings } = s
  const rate = settings.commission ?? 0
  const stock = stockReport(s, 'Остатки и сроки')
  const stockValue = sum(stock.rows.map((row) => Number(row.values[6])))
  const stockLow = Number(stock.stats[1].value)
  const stockExpiry = stock.stats[2].value
  const stockNoSales = Number(stock.stats[3].value)
  const rows: ReportRow[] = bins.flatMap((bin) => {
    const range = { from: bin.id, to: bin.to, mode: '' }
    const delivered = sales.filter((o) => within(shipmentDay(o)!, range)),
      acts = refunds.filter((r) => within(r.date, range)),
      received = payments.filter((p) => within(p.date, range)),
      revenueEntries = m.entries.filter((e) => within(e.date, range)),
      created = s.orders.filter((o) => within(o.createdOn ?? day(0, new Date(o.created)), range)),
      planned = s.orders.filter((o) => o.status !== 'Отменён' && within(o.date, range)),
      cancelled = s.orders.filter((o) => o.status === 'Отменён' && within(o.date, range)),
      open = planned.filter((o) => isOpen(o) && posted(o)),
      activities = s.activities.filter((a) => within(a.date, range)),
      tasks = s.clients.filter((c) => c.nextDate && within(c.nextDate, range))
    const items = delivered.flatMap(productShares)
    const gross = sum(delivered.map((o) => o.total)),
      cash = sum(
        acts.filter((a) => (a.resolution ?? 'Возврат денег') === 'Возврат денег').map((a) => a.total),
      ),
      revenue = sum(revenueEntries.map((e) => e.amount)),
      cashDiscounts = sum(
        acts.filter((a) => a.resolution === 'Скидка').map((a) => reportReturnAmount(s, a)),
      )
    const stockToday = s.products.length > 0 && within(s.today, range)
    const hasInformation =
      delivered.length +
        revenueEntries.length +
        created.length +
        planned.length +
        cancelled.length +
        received.length +
        acts.length +
        activities.length +
        tasks.length >
        0 || stockToday
    if (!hasInformation) return []
    const links = [
      ...delivered.map((o) => docLink(o)),
      ...acts.map((r) => docLink(r, money(r.total), r.resolution ?? 'Возврат денег')),
      ...received.map((p) => ({
        label: 'Оплата · ' + p.order.buyer.name + ' · № ' + p.order.number,
        href: '#/orders/' + p.order.id,
        value: money(p.amount),
      })),
      ...[...new Set([...created, ...planned, ...open])].map((o) => docLink(o)),
      ...activities.map((a) => ({
        label: 'Контакт · ' + a.client.name + ' · ' + a.stage,
        href: '#/clients/' + a.client.id,
        value: a.result,
      })),
      ...tasks.map((c) => ({
        label: 'Задача · ' + c.name,
        href: '#/clients/' + c.id,
        value: c.nextAction,
      })),
    ]
    const row: ReportRow = {
      id: bin.id,
      title: bin.label,
      note:
        'Торговых точек с отгрузкой · ' +
        new Set(delivered.map((o) => o.clientId)).size +
        (stockToday ? ' · Остатки на сегодня' : ''),
      values: [
        revenue,
        gross,
        delivered.length,
        sum(received.map((p) => p.amount)),
        sum(delivered.map(orderDiscount)),
        acts.length,
        cash,
        sum(acts.map((r) => r.total)),
        income(revenue, rate),
        new Set(delivered.map((o) => o.clientId)).size,
        new Set(items.map((item) => item.line.productId)).size,
        sum(items.map((item) => item.line.qty)),
        created.length,
        sum(created.map(orderAmount)),
        planned.length,
        sum(planned.map(orderAmount)),
        open.length,
        cancelled.length,
        sum(cancelled.map(orderAmount)),
        received.length,
        cashDiscounts,
        acts.filter((a) => a.resolution === 'Обмен').length,
        stockToday ? stockValue : 0,
        stockToday ? stockLow : 0,
        stockToday ? stockExpiry : '',
        stockToday ? stockNoSales : 0,
        activities.length,
        activities.filter((a) => a.sample).length,
        tasks.length,
      ],
      links,
    }
    return [row]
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
    explanation: `Выручка учитывает только оплату отгруженного товара. Аванс попадает в расчёт в день отгрузки, погашение долга — в день оплаты. Возвраты ${settings.deductReturns ? 'учтены в пределах оплаченного, с переносом зачётов' : 'не вычитаются'}. Поступления включают авансы. Оплаты без даты показаны в день отгрузки.`,
    columns: [
      ['Выручка', 'rub'],
      ['Отгружено', 'rub'],
      ['Отгрузок'],
      ['Поступления', 'rub'],
      ['Скидки', 'rub'],
      ['Возвраты'],
      ['Возврат денег', 'rub'],
      ['Все акты', 'rub'],
      ['Доход', 'rub'],
      ['Клиенты с отгрузкой'],
      ['Позиций отгружено'],
      ['Единиц отгружено'],
      ['Заявок создано'],
      ['Сумма заявок', 'rub'],
      ['План отгрузок'],
      ['Сумма плана', 'rub'],
      ['Заявки в работе'],
      ['Отменено по плану'],
      ['Сумма отменённых', 'rub'],
      ['Оплат · операций'],
      ['Возвраты · скидки', 'rub'],
      ['Возвраты · обмены'],
      ['Склад · стоимость', 'rub'],
      ['Склад · мало товара'],
      ['Склад · истекает / истёк', 'text'],
      ['Склад · без продаж'],
      ['Контакты · встречи'],
      ['Контакты · образцы'],
      ['Контакты · задачи'],
    ],
    rows,
    trend: [0, 1, 2, 3, 7],
    sumColumns: [
      0, 1, 2, 3, 4, 5, 6, 7, 8, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 25, 26, 27, 28,
    ],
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
        value: money(income(m.revenue, rate)),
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
