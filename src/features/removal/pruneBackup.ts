import type { Backup } from '@/types/Backup'
import type { Removal } from '@/types/Removal'
import { validateBackup } from '@/features/sync/validateBackup'
import { returnStock } from '@/features/returns/returnStock'
import { posted } from '@/entities/orders/posted'
import { sum } from '@/shared/lib/sum'
import { allocateCredits } from '@/entities/orders/allocateCredits'
import { cashRefund } from '@/entities/orders/cashRefund'
import { documentMeta } from '@/features/pdf/documentMeta'
export function pruneBackup(source: Backup, changes: Removal[]) {
  const data = structuredClone(source)
  const removed = new Set(changes.map((r) => r.kind + ':' + r.id))
  const orders = data.orders.filter(
    (o) => removed.has('client:' + o.clientId) || removed.has('order:' + o.id),
  )
  const ids = new Set(orders.map((o) => o.id))
  const acts = data.returns.filter(
    (r) =>
      removed.has('client:' + r.clientId) ||
      removed.has('return:' + r.id) ||
      r.lines.some((l) => ids.has(l.sourceId ?? '')),
  )
  const actIds = new Set(acts.map((r) => r.id))
  const affected = new Set(acts.flatMap((r) => r.lines.map((l) => l.sourceId)))
  const clients = new Set([...acts, ...orders].map((d) => d.clientId))
  const removedClients = data.clients.filter((c) => removed.has('client:' + c.id))
  data.clients = data.clients.filter((c) => !removed.has('client:' + c.id))
  data.products = data.products.filter((p) => !removed.has('product:' + p.id))
  const stock = new Map(data.products.map((p) => [p.id, p]))
  for (const order of orders.filter(posted))
    for (const l of order.lines) {
      const p = stock.get(l.productId)
      if (p?.stockMode === 'tracked' && l.tracked !== false) p.stock += l.qty
    }
  for (const r of acts)
    for (const id of new Set(r.lines.map((l) => l.productId))) {
      const p = stock.get(id)
      if (p?.stockMode === 'tracked') p.stock -= returnStock(r, id)
    }
  for (const c of removedClients)
    for (const a of c.activities) {
      const l = a.sample,
        p = l && stock.get(l.productId)
      if (l && p?.stockMode === 'tracked' && l.tracked !== false) p.stock += l.qty
    }
  if (data.products.some((p) => p.stock < 0))
    throw Error('Нельзя отменить возврат. Принятый товар уже использован, проверьте остаток.')
  if (data.workspace) {
    if (removed.has('client:' + data.workspace.clientId)) delete data.workspace
    else
      data.workspace.lines = data.workspace.lines.filter((l) => !removed.has('product:' + l.productId))
  }
  data.returns = data.returns.filter((r) => !actIds.has(r.id))
  for (const client of data.clients) {
    const deletedNumbers = new Set(
      orders.filter((o) => o.clientId === client.id).map((o) => 'Принята заявка № ' + o.number),
    )
    if (deletedNumbers.size)
      client.activities = client.activities.filter((a) =>
        a.orderId ? !ids.has(a.orderId) : !deletedNumbers.has(a.result),
      )
  }
  const remaining = data.orders.filter((o) => !ids.has(o.id))
  const revised = allocateCredits(
    remaining
      .filter((o) => clients.has(o.clientId))
      .map((o) => {
        if (!affected.has(o.id)) return o
        const adjustment = sum(
          data.returns
            .filter((r) => r.orderId === o.id && r.resolution === 'Скидка')
            .map((r) => r.credit ?? 0),
        )
        return {
          ...o,
          adjustment,
          total: sum([...o.lines.map((l) => l.lineTotal), -adjustment]),
          refunded: cashRefund(o.id, data.returns),
        }
      }),
  )
  const updated = new Map(revised.map((o) => [o.id, o]))
  data.orders = remaining.map((o) => updated.get(o.id) ?? o)
  const kept = new Map(data.orders.map((o) => [o.id, o]))
  const changed = new Set(
    remaining
      .filter((o) => affected.has(o.id) || JSON.stringify(o) !== JSON.stringify(kept.get(o.id)))
      .map((o) => o.id),
  )
  data.invoices = data.invoices
    .filter(
      (d) =>
        !removed.has('client:' + d.clientId) &&
        !ids.has(d.id) &&
        !actIds.has(d.id) &&
        !(
          d.kind === 'statement' &&
          (removed.has('statement:' + d.id) || d.orderIds.some((id) => affected.has(id)))
        ) &&
        !(d.kind === 'summary' && removed.has('summary:' + d.id)) &&
        !d.orderIds.some((id) => ids.has(id)),
    )
    .map((d) => {
      if (d.kind === 'order' && changed.has(d.id)) return documentMeta(kept.get(d.id)!)
      if (d.kind === 'summary' && d.orderIds.some((id) => changed.has(id)))
        return {
          ...d,
          pdf: undefined,
          total: sum(d.orderIds.map((id) => kept.get(id)!.total)),
          received: sum(d.orderIds.map((id) => kept.get(id)!.paid)),
        }
      return d
    })
  return validateBackup(data)
}
