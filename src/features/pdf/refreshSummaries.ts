import type { Order } from '@/types/Order'
import { db } from '@/shared/db/db'
import { sum } from '@/shared/lib/sum'
import { posted } from '@/entities/orders/posted'
export async function refreshSummaries(before: Order, after: Order) {
  for (const summary of await db.invoices.where('kind').equals('summary').toArray()) {
    if (!summary.orderIds.includes(before.id)) continue
    if (!posted(after) || after.clientId !== before.clientId)
      throw Error('Заказ включён в сводную накладную')
    const linked = (await db.orders.bulkGet(summary.orderIds)).map((item) =>
      item?.id === after.id ? after : item,
    )
    if (linked.some((item) => !item)) throw Error('Не найден заказ в сводной накладной')
    await db.invoices.update(summary.id, {
      total: sum(linked.map((o) => o!.total)),
      received: sum(linked.map((o) => o!.paid)),
      pdf: undefined,
    })
  }
}
