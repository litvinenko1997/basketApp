import type { Order } from '@/types/Order'
import { posted } from '@/entities/orders/posted'
import { shipmentDay } from '@/entities/orders/shipmentDay'
import { settleStatus } from '@/entities/orders/settleStatus'
import { balance } from '@/entities/orders/balance'
import { groupRows } from '@/entities/analytics/groupRows'
// Сначала гасится исходная накладная. Переносится только остаток сверх уже оплаченной суммы.
export function allocateCredits(input: Order[]) {
  const orders = input.map((o) => {
    const copy = { ...o }
    delete copy.transfers
    return copy
  })
  for (const group of groupRows(orders.filter(posted), (o) => o.clientId).values()) {
    const debts = group
      .filter((o) => balance(o) > 0)
      .sort((a, b) => {
        const x = shipmentDay(a),
          y = shipmentDay(b)
        return (
          Number(!!y) - Number(!!x) ||
          (x ?? '').localeCompare(y ?? '') ||
          a.created.localeCompare(b.created) ||
          a.id.localeCompare(b.id)
        )
      })
    const sources = group
      .filter((o) => !!shipmentDay(o) && balance(o) < 0)
      .sort((a, b) => a.created.localeCompare(b.created) || a.id.localeCompare(b.id))
    let i = 0
    const cents = debts.map((o) => Math.round(balance(o) * 100))
    for (const o of sources) {
      let left = -Math.round(balance(o) * 100)
      while (left > 0 && i < debts.length) {
        const d = debts[i],
          pay = Math.min(cents[i], left)
        ;(d.transfers ??= []).push({ id: o.id, number: o.number, amount: pay / 100 })
        ;(o.transfers ??= []).push({ id: d.id, number: d.number, amount: -pay / 100 })
        left -= pay
        cents[i] -= pay
        if (!cents[i]) i++
      }
    }
    for (const o of group) {
      const shipped = shipmentDay(o)
      o.status = settleStatus(o)
      if (o.shippedOn === undefined && shipped !== shipmentDay(o)) o.shippedOn = shipped
    }
  }
  return orders
}
