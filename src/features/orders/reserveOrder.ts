import type { Order } from '@/types/Order'
import { db } from '@/shared/db/db'
import { posted } from '@/entities/orders/posted'
import { shipmentDay } from '@/entities/orders/shipmentDay'
export async function reserveOrder(order: Order, previous?: Order) {
  const before = previous && posted(previous) ? previous.lines : []
  const after = posted(order) ? order.lines : []
  for (const id of new Set([...before, ...after].map((l) => l.productId))) {
    const old = before.find((l) => l.productId === id)
    const next = after.find((l) => l.productId === id)
    const p = await db.products.get(id)
    const date = shipmentDay(order) ?? order.date
    const delta =
      (next?.tracked === false ? 0 : (next?.qty ?? 0)) - (old?.tracked === false ? 0 : (old?.qty ?? 0))
    if (next) {
      if (!p?.active && (!old || next.qty > old.qty)) throw Error(next.name + ' недоступен в каталоге')
      if ((next.expires && next.expires < date) || (p?.expires && p.expires < date))
        throw Error(next.name + ' — срок годности истечёт к дате отгрузки')
      if ((next.produced && next.produced > date) || (p?.produced && p.produced > date))
        throw Error(next.name + ' — проверьте дату изготовления')
      if (p && next.tracked !== (p.stockMode === 'tracked') && !old)
        throw Error('Режим учёта изменился. Откройте заявку ещё раз.')
    }
    if (!p || p.stockMode !== 'tracked' || !delta) continue
    if (delta > p.stock) throw Error(p.name + ' — остаток ' + p.stock + ' ' + p.unit)
    await db.products.update(p.id, { stock: p.stock - delta })
  }
}
