import type { Order } from '@/types/Order'
export function productShares(order: Order) {
  // Распределяем общую скидку в копейках, чтобы сумма строк совпала с накладной.
  const cents = Math.round(order.total * 100)
  const full = order.lines.reduce((a, l) => a + Math.round(l.lineTotal * 100), 0)
  let cursor = 0,
    used = 0
  return order.lines.map((line) => {
    cursor += Math.round(line.lineTotal * 100)
    const next = full ? Math.round(cents * (cursor / full)) : 0
    const amount = (next - used) / 100
    used = next
    return { line, amount, order }
  })
}
