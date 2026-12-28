import type { Order } from '@/types/Order'
import type { ReturnRecord } from '@/types/ReturnRecord'
import { db } from '@/shared/db/db'
import { shortDate } from '@/shared/lib/shortDate'
import { pdfMoney } from './pdfMoney'
import { cashRefund } from '@/entities/orders/cashRefund'
export async function relatedActs(orders: Order[], supplied?: ReturnRecord[]) {
  const numbers = new Map(orders.map((o) => [o.id, o]))
  const records =
    supplied ??
    (await db.returns
      .where('orderId')
      .anyOf([...numbers.keys()])
      .toArray())
  const details = new Map<string, string[]>()
  for (const act of [...records].sort(
    (a, b) => a.date.localeCompare(b.date) || a.number.localeCompare(b.number, 'ru'),
  )) {
    if (!act.orderId || numbers.get(act.orderId)?.clientId !== act.clientId) continue
    const resolution = act.resolution ?? 'Возврат денег'
    const amount =
      resolution === 'Обмен'
        ? 'без доплаты'
        : pdfMoney(resolution === 'Скидка' ? (act.credit ?? 0) : cashRefund(act.orderId, [act]))
    const items = details.get(act.orderId) ?? []
    items.push(
      'Акт № ' + act.number + ' от ' + shortDate(act.date) + '    ·    ' + resolution + '    ' + amount,
    )
    details.set(act.orderId, items)
  }
  return details
}
