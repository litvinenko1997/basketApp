import type { Order } from '@/types/Order'
import type { ReturnRecord } from '@/types/ReturnRecord'
import { posted } from '@/entities/orders/posted'
import { shipmentDay } from '@/entities/orders/shipmentDay'
import { round } from '@/shared/lib/round'
export function validateReturnLinks(records: ReturnRecord[], orders: Map<string, Order>) {
  const claimed = new Set<string>()
  for (const r of records) {
    const lines = new Set<string>()
    if (r.resolution === 'Скидка' && (!r.orderId || !r.credit || r.credit < 0))
      throw Error('Скидка без исходной накладной')
    if (r.restock !== undefined && r.resolution === 'Обмен' && r.replacements?.length !== r.lines.length)
      throw Error('Проверьте товары для обмена')
    for (const [index, l] of r.lines.entries()) {
      const o = orders.get(l.sourceId ?? '')
      const source = o?.lines.find((a) => a.productId === l.productId)
      const key = JSON.stringify([l.sourceId, l.productId])
      if (!o || !posted(o) || o.clientId !== r.clientId || !source || (r.orderId && r.orderId !== o.id))
        throw Error('Не найдена исходная продажа')
      if (lines.has(key)) throw Error('Повтор позиции в акте возврата')
      lines.add(key)
      if (
        source.sku !== l.sku ||
        source.unit !== l.unit ||
        source.priceAtOrder !== l.priceAtOrder ||
        source.discount !== l.discount ||
        source.vat !== l.vat ||
        source.name !== l.name ||
        (r.restock !== undefined &&
          Math.abs(round((source.lineTotal * l.qty) / source.qty) - l.lineTotal) > 0.011)
      )
        throw Error('Позиция возврата не соответствует накладной')
      if (r.restock === undefined) continue
      if (claimed.has(key) && o.createdOn) throw Error('Повторный возврат по одной позиции')
      claimed.add(key)
      const shipped = shipmentDay(o)
      if (!shipped || shipped > r.date) throw Error('Возврат раньше отгрузки')
      const replacement = r.replacements?.[index]
      if (
        r.resolution === 'Обмен'
          ? replacement?.productId !== l.productId || replacement.qty !== l.qty
          : r.replacements?.length
      )
        throw Error('Проверьте товары для обмена')
    }
  }
}
