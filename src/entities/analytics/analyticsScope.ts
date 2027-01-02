import type { Data } from '@/types/Data'
import type { Period } from '@/types/Period'
import type { AnalyticsFilters } from '@/types/AnalyticsFilters'
import { collections } from '@/entities/metrics/collections'
import { metrics } from '@/entities/metrics/metrics'
import { previousPeriod } from '@/entities/metrics/previousPeriod'
import { within } from '@/shared/lib/within'
import { round } from '@/shared/lib/round'
import { shipmentDay } from '@/entities/orders/shipmentDay'
import { groupRows } from '@/entities/analytics/groupRows'
import { calendarDays } from '@/entities/analytics/calendarDays'
import { day } from '@/shared/lib/day'
export function analyticsScope(data: Data, period: Period, filters: AnalyticsFilters) {
  const { today, settings, products } = data
  const clients = data.clients.filter(
    (c) =>
      (!filters.clientId || c.id === filters.clientId) &&
      (!filters.locality || filters.locality === c.locality) &&
      (!filters.route || filters.route === c.route) &&
      (!filters.stage || filters.stage === c.stage) &&
      (!filters.kind || filters.kind === c.kind) &&
      (!filters.district || filters.district === c.district),
  )
  const buyers = new Map(clients.map((c) => [c.id, c]))
  const orders = data.orders.filter((o) => buyers.has(o.clientId))
  const returns = data.returns.filter((r) => buyers.has(r.clientId))
  const current = metrics(orders, returns, clients, period, today, settings.deductReturns)
  const previous =
    period.mode !== 'Всё время' &&
    calendarDays('0001-01-01', period.from) > calendarDays(period.from, period.to)
      ? previousPeriod(period)
      : undefined
  const prior = previous
    ? metrics(orders, returns, clients, previous, today, settings.deductReturns)
    : undefined
  const sales = current.sales,
    refunds = current.refunds
  const changes = collections(orders, '0001-01-01', '9999-12-31').map((e) => ({
    ...e,
    amount: round(e.after - e.before),
  }))
  const payments = changes.filter((p) => within(p.date, period))
  const activities = clients
    .flatMap((c) =>
      (c.activities ?? [])
        .filter((a) => !a.event)
        .map((a) => ({ ...a, client: c, date: day(0, new Date(a.at)) })),
    )
    .filter((a) => within(a.date, period))
  return {
    clients,
    orders,
    returns,
    sales,
    refunds,
    buyers,
    settings,
    products,
    today,
    period,
    current,
    previous,
    prior,
    changes,
    payments,
    activities,
    productById: new Map(products.map((p) => [p.id, p])),
    orderById: new Map(orders.map((o) => [o.id, o])),
    shippedByClient: groupRows(orders.filter(shipmentDay), (o) => o.clientId),
    revenueByClient: groupRows(current.entries, (e) => e.order.clientId),
    salesByClient: groupRows(sales, (o) => o.clientId),
    returnsByClient: groupRows(refunds, (r) => r.clientId),
  }
}
