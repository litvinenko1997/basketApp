import type { Order } from '@/types/Order'
import type { ProductionRow } from '@/types/ProductionRow'
export function productionRows(orders: Order[]) {
  const rows = new Map<string, ProductionRow>()
  for (const order of orders)
    for (const l of order.lines) {
      const key = JSON.stringify([l.productId, l.unit])
      const row = rows.get(key) ?? { sku: l.sku, name: l.name, unit: l.unit, qty: 0, orders: 0 }
      row.qty += l.qty
      row.orders++
      rows.set(key, row)
    }
  return [...rows.values()].sort((a, b) => a.name.localeCompare(b.name, 'ru'))
}
