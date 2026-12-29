import type { StatementRange } from '@/types/StatementRange'
import type { StatementLine } from '@/types/StatementLine'
import type { Order } from '@/types/Order'
import type { ReturnRecord } from '@/types/ReturnRecord'
import { posted } from '@/entities/orders/posted'
import { shipmentDay } from '@/entities/orders/shipmentDay'
import { sum } from '@/shared/lib/sum'
import { returnSettlementAmount } from '@/entities/returns/returnSettlementAmount'
export function statement(
  clientId: string,
  orders: Order[],
  acts: ReturnRecord[],
  range: StatementRange,
) {
  // Только первичные операции. Внутренние зачёты между накладными не меняют баланс клиента.
  const events: StatementLine[] = [],
    ids = new Set<string>()
  let estimated = false
  const sales = orders.filter((o) => o.clientId === clientId && posted(o))
  const numbers = new Map(sales.map((o) => [o.id, o.number]))
  for (const o of sales) {
    const date = shipmentDay(o)
    const href = '#/orders/' + o.id
    const number = ' № ' + o.number
    if (date && date <= range.to) {
      events.push({
        date,
        title: 'Отгрузка' + number,
        amount: sum(o.lines.map((l) => l.lineTotal)),
        href,
        balance: 0,
      })
      ids.add(o.id)
    }
    const first = o.paymentChanges?.[0]?.before ?? o.paid
    const assumed = date || o.createdOn || o.created.slice(0, 10)
    if (first && assumed && assumed <= range.to) {
      estimated = true
      events.push({ date: assumed, title: 'Оплата без даты' + number, amount: -first, href, balance: 0 })
      ids.add(o.id)
    }
    for (const p of o.paymentChanges ?? []) {
      if (p.date > range.to) continue
      const amount = sum([p.before, -p.after])
      const title =
        (amount > 0 ? 'Корректировка оплаты' : !date || p.date < date ? 'Аванс' : 'Оплата') + number
      events.push({ date: p.date, title, amount, href, balance: 0 })
      ids.add(o.id)
    }
  }
  for (const r of acts) {
    if (r.clientId !== clientId || r.date > range.to) continue
    if (
      !r.settlementOrderId &&
      r.deliveryMode !== undefined &&
      r.deliveryMode !== 'delivered'
    )
      continue
    const settlement = r.settlementOrderId
      ? sales.find((order) => order.id === r.settlementOrderId)
      : undefined
    if (r.settlementOrderId && !settlement) continue
    if (settlement && !shipmentDay(settlement)) continue
    const source = new Set(
      r.lines.map((l) => l.sourceId ?? r.orderId).filter((id): id is string => !!id),
    )
    const documents = settlement
      ? [settlement.number]
      : [...source].map((id) => numbers.get(id)).filter(Boolean)
    const label = r.resolution ?? 'Возврат денег'
    const amount = settlement
      ? returnSettlementAmount(r, settlement)
      : label === 'Обмен'
        ? 0
        : label === 'Скидка'
          ? (r.credit ?? 0)
          : r.total
    const settledOn = settlement ? shipmentDay(settlement)! : r.date
    const eventDate = settledOn > r.date ? settledOn : r.date
    if (eventDate > range.to) continue
    events.push({
      date: eventDate,
      title:
        label + ' · акт № ' + r.number + (documents.length ? ' / накл. ' + documents.join(', ') : ''),
      amount: amount ? -amount : 0,
      href: '#/returns/' + r.id,
      balance: 0,
    })
    source.forEach((id) => ids.add(id))
  }
  events.sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      Number(b.title.startsWith('Отгрузка')) - Number(a.title.startsWith('Отгрузка')) ||
      a.title.localeCompare(b.title, 'ru', { numeric: true }),
  )
  const opening = sum(events.filter((e) => e.date < range.from).map((e) => e.amount))
  let closing = opening
  const rows = events
    .filter((e) => e.date >= range.from)
    .map((e) => {
      closing = sum([closing, e.amount])
      return { ...e, balance: closing }
    })
  const debit = sum(rows.map((e) => Math.max(0, e.amount))),
    credit = sum(rows.map((e) => Math.max(0, -e.amount)))
  return { rows, opening, closing, debit, credit, estimated, orderIds: [...ids].sort() }
}
