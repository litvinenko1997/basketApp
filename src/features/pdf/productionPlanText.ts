import type { Order } from '@/types/Order'
import { productionRows } from '@/entities/orders/productionRows'
import { shortDate } from '@/shared/lib/shortDate'

export function productionPlanText(date: string, orders: Order[]) {
  const rows = productionRows(orders)
  const totals = new Map<string, number>()
  for (const row of rows) totals.set(row.unit, (totals.get(row.unit) ?? 0) + row.qty)
  return [
    'План производства · ' + shortDate(date),
    'Клиентов: ' +
      new Set(orders.map((order) => order.clientId)).size +
      ' · Заявок: ' +
      orders.length +
      ' · Товаров: ' +
      rows.length,
    '',
    ...rows.map(
      (row, index) =>
        index +
        1 +
        '. ' +
        row.sku +
        ' — ' +
        row.name +
        ' — ' +
        row.qty +
        ' ' +
        row.unit +
        ' — заявок: ' +
        row.orders,
    ),
    '',
    'Итого: ' + [...totals].map(([unit, qty]) => qty + ' ' + unit).join(' · '),
  ].join('\n')
}
