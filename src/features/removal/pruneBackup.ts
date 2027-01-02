import { Backup } from '@/types/Backup'
import type { Removal } from '@/types/Removal'
import { validateBackup } from '@/features/sync/validateBackup'
import { returnStock } from '@/features/returns/returnStock'
import { posted } from '@/entities/orders/posted'
import { sum } from '@/shared/lib/sum'
import { allocateCredits } from '@/entities/orders/allocateCredits'
import { documentMeta } from '@/features/pdf/documentMeta'
import { attachPendingReturns } from '@/features/returns/attachPendingReturns'
import { reconcileReturnCredits } from '@/entities/returns/reconcileReturnCredits'
export function pruneBackup(source: Backup, changes: Removal[]) {
  const data = structuredClone(source)
  const removed = new Set(changes.map((r) => r.kind + ':' + r.id))
  if (
    changes.every((change) => change.kind === 'summary' || change.kind === 'statement') &&
    changes.length
  ) {
    data.invoices = data.invoices.filter(
      (invoice) => !changes.some((change) => change.id === invoice.id),
    )
    const parsed = Backup.safeParse(data)
    if (!parsed.success) throw Error('Не удалось удалить сводный документ: неверные данные приложения')
    return parsed.data
  }
  const orders = data.orders.filter(
    (o) => removed.has('client:' + o.clientId) || removed.has('order:' + o.id),
  )
  const ids = new Set(orders.map((o) => o.id))
  const linked = new Set(orders.flatMap((o) => o.includedReturnIds ?? []))
  const acts = data.returns.filter(
    (r) =>
      removed.has('client:' + r.clientId) ||
      removed.has('return:' + r.id) ||
      ids.has(r.orderId ?? '') ||
      ids.has(r.settlementOrderId ?? '') ||
      linked.has(r.id) ||
      r.lines.some((l) => ids.has(l.sourceId ?? '')),
  )
  const actIds = new Set(acts.map((r) => r.id))
  const affected = new Set([
    ...acts.flatMap((r) => r.lines.map((l) => l.sourceId)),
    ...acts.map((r) => r.settlementOrderId),
  ])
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
  const returnById = new Map(data.returns.map((r) => [r.id, r])),
    detached = new Set<string>()
  if (data.workspace?.includedReturnIds) {
    data.workspace.includedReturnIds = data.workspace.includedReturnIds.filter(
      (id) => returnById.get(id)?.clientId === data.workspace?.clientId,
    )
    if (!data.workspace.includedReturnIds.length) delete data.workspace.includedReturnIds
  }
  data.orders = data.orders.map((o) => {
    if (!o.includedReturnIds) return o
    const includedReturnIds = o.includedReturnIds.filter(
      (id) => returnById.get(id)?.clientId === o.clientId,
    )
    if (includedReturnIds.length === o.includedReturnIds.length) return o
    detached.add(o.id)
    const order = { ...o }
    if (includedReturnIds.length) order.includedReturnIds = includedReturnIds
    else delete order.includedReturnIds
    return order
  })
  for (const client of data.clients) {
    const deletedNumbers = new Set(
      orders.filter((o) => o.clientId === client.id).map((o) => 'Принята заявка № ' + o.number),
    )
    if (deletedNumbers.size)
      client.activities = client.activities.filter((a) =>
        a.orderId ? !ids.has(a.orderId) : !deletedNumbers.has(a.result),
      )
  }
  const beforeAssignment = new Map(data.orders.map((o) => [o.id, o]))
  const attached = attachPendingReturns(
    data.orders.filter((o) => !ids.has(o.id)),
    data.returns,
  )
  data.orders = attached.orders
  data.returns = attached.records
  for (const order of data.orders)
    if (JSON.stringify(beforeAssignment.get(order.id)) !== JSON.stringify(order)) detached.add(order.id)
  const remaining = data.orders
  const revised = allocateCredits(reconcileReturnCredits(remaining, data.returns))
  const updated = new Map(revised.map((o) => [o.id, o]))
  data.orders = remaining.map((o) => updated.get(o.id) ?? o)
  const kept = new Map(data.orders.map((o) => [o.id, o]))
  const changed = new Set(
    remaining
      .filter(
        (o) =>
          detached.has(o.id) ||
          affected.has(o.id) ||
          JSON.stringify(o) !== JSON.stringify(kept.get(o.id)),
      )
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
