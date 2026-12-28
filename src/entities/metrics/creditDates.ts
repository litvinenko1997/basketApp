import type { Order } from '@/types/Order'
import { shipmentDay } from '@/entities/orders/shipmentDay'
import { sum } from '@/shared/lib/sum'
export function creditDates(
  orders: Order[],
  reductions: Map<string, { date: string; amount: number }[]>,
) {
  const credits = new Map<string, { date: string; amount: number }[]>()
  for (const o of orders) {
    const dates = reductions.get(o.id)
    const sourceDay = shipmentDay(o)
    if (!sourceDay || !dates?.length) continue
    const sorted = [...dates].sort((a, b) => a.date.localeCompare(b.date))
    let unpaid = sum([...o.lines.map((l) => l.lineTotal), -o.paid])
    let i = 0,
      available = 0
    for (const transfer of o.transfers ?? []) {
      if (transfer.amount >= 0) continue
      let left = -transfer.amount
      while (left > 0 && (i < sorted.length || available > 0)) {
        if (available <= 0) {
          const cut = sorted[i++]
          const used = Math.min(unpaid, cut.amount)
          unpaid = sum([unpaid, -used])
          available = sum([cut.amount, -used])
          if (!available) continue
        }
        const amount = Math.min(left, available)
        const list = credits.get(transfer.id) ?? []
        list.push({ date: sorted[i - 1].date, amount })
        credits.set(transfer.id, list)
        available = sum([available, -amount])
        left = sum([left, -amount])
      }
    }
  }
  return credits
}
