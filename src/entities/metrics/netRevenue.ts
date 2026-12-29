import type { Order } from '@/types/Order'
import type { ReturnRecord } from '@/types/ReturnRecord'
import type { Period } from '@/types/Period'
import type { RevenueEntry } from '@/types/RevenueEntry'
import { shipmentDay } from '@/entities/orders/shipmentDay'
import { sum } from '@/shared/lib/sum'
import { within } from '@/shared/lib/within'
import { round } from '@/shared/lib/round'
import { creditDates } from './creditDates'
import { returnSettlementAmount } from '@/entities/returns/returnSettlementAmount'
export function netRevenue(orders: Order[], returns: ReturnRecord[], period: Period, deduct = false) {
  const entries: RevenueEntry[] = []
  const reductions = new Map<string, { date: string; amount: number }[]>()
  if (deduct)
    for (const act of returns) {
      if (act.settlementOrderId) {
        const order = orders.find((candidate) => candidate.id === act.settlementOrderId)
        if (!order) continue
        const list = reductions.get(order.id) ?? []
        list.push({
          date: act.date < (shipmentDay(order) ?? act.date) ? shipmentDay(order)! : act.date,
          amount: returnSettlementAmount(act, order),
        })
        reductions.set(order.id, list)
        continue
      }
      if (act.deliveryMode !== undefined && act.deliveryMode !== 'delivered') continue
      const ids = new Set(act.lines.map((l) => l.sourceId ?? act.orderId))
      for (const id of ids) {
        if (!id) continue
        const amount =
          act.resolution === 'Скидка'
            ? (act.credit ?? 0)
            : sum(act.lines.filter((l) => (l.sourceId ?? act.orderId) === id).map((l) => l.lineTotal))
        const list = reductions.get(id) ?? []
        list.push({ date: act.date, amount })
        reductions.set(id, list)
      }
    }
  const credits = creditDates(orders, reductions)
  for (const order of orders) {
    const shipped = shipmentDay(order)
    if (!shipped) continue
    const changes = order.paymentChanges ?? []
    const events = changes.map((p) => ({
      date: p.date < shipped ? shipped : p.date,
      paid: round(p.after - p.before),
      cut: 0,
      reason: p.after < p.before ? 'Корректировка' : p.date < shipped ? 'Предоплата' : 'Оплата',
    }))
    const initial = changes[0]?.before ?? order.paid
    if (initial) events.unshift({ date: shipped, paid: initial, cut: 0, reason: 'Оплата без даты' })
    if (deduct) {
      for (const act of reductions.get(order.id) ?? [])
        events.push({
          date: act.date < shipped ? shipped : act.date,
          paid: 0,
          cut: act.amount,
          reason: 'Возврат по акту',
        })
      for (const t of credits.get(order.id) ?? [])
        events.push({
          date: t.date < shipped ? shipped : t.date,
          paid: t.amount,
          cut: 0,
          reason: 'Зачёт',
        })
    }
    let limit = sum(order.lines.map((l) => l.lineTotal)),
      paid = 0,
      recognised = 0
    for (const event of events.sort((a, b) => a.date.localeCompare(b.date))) {
      limit = sum([limit, -event.cut])
      paid = sum([paid, event.paid])
      // Возврат неоплаченного товара уменьшает долг. Корректируем только уже признанную часть.
      const current = deduct ? Math.min(paid, Math.max(0, limit)) : paid
      const amount = sum([current, -recognised])
      if (amount && within(event.date, period))
        entries.push({ date: event.date, order, amount, reason: event.reason })
      recognised = current
    }
  }
  return { entries, revenue: sum(entries.map((e) => e.amount)) }
}
