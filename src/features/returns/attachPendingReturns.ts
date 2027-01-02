import type { Order } from '@/types/Order'
import type { ReturnRecord } from '@/types/ReturnRecord'
import { posted } from '@/entities/orders/posted'
import { shipmentDay } from '@/entities/orders/shipmentDay'

export function attachPendingReturns(orders: Order[], records: ReturnRecord[]) {
  const acts = new Map(records.map((record) => [record.id, { ...record }]))
  const next = orders.map((order) => {
    const copy = { ...order }
    if (order.includedReturnIds) copy.includedReturnIds = [...order.includedReturnIds]
    return copy
  })
  const owners = new Map<string, string>()
  for (const order of next) {
    const includedReturnIds = (order.includedReturnIds ?? []).filter((id) => {
      const record = acts.get(id)
      if (!record || record.clientId !== order.clientId)
        throw Error('Не найдена связь заявки с актом возврата')
      if (owners.has(id)) throw Error('Акт возврата привязан к нескольким заявкам')
      if (record.deliveryMode === 'standalone' || record.deliveryMode === 'delivered') return false
      if (record.settlementOrderId && record.settlementOrderId !== order.id)
        throw Error('Акт возврата привязан к другой накладной')
      if (record.deliveryMode === 'nextOrder' && !posted(order)) return false
      owners.set(id, order.id)
      if (record.deliveryMode === 'nextOrder') record.settlementOrderId = order.id
      return true
    })
    if (includedReturnIds.length) order.includedReturnIds = includedReturnIds
    else delete order.includedReturnIds
  }
  for (const record of acts.values()) {
    if (!record.settlementOrderId) continue
    const target = next.find((order) => order.id === record.settlementOrderId)
    if (!target || target.clientId !== record.clientId || !posted(target)) {
      delete record.settlementOrderId
      continue
    }
    if (record.deliveryMode === 'nextOrder') {
      if (!owners.has(record.id)) {
        target.includedReturnIds = [...(target.includedReturnIds ?? []), record.id]
        owners.set(record.id, target.id)
      }
    } else if (owners.has(record.id)) {
      const owner = next.find((order) => order.id === owners.get(record.id))!
      owner.includedReturnIds = owner.includedReturnIds?.filter((id) => id !== record.id)
      if (!owner.includedReturnIds?.length) delete owner.includedReturnIds
      owners.delete(record.id)
    }
  }
  const hidden = new Set(next.filter((o) => o.invoiceDeleted).map((o) => o.id))
  const candidates = next
    .filter((order) => !order.invoiceDeleted && posted(order) && !shipmentDay(order))
    .sort(
      (a, b) =>
        a.date.localeCompare(b.date) || a.created.localeCompare(b.created) || a.id.localeCompare(b.id),
    )
  const pending = [...acts.values()]
    .filter(
      (record) =>
        !record.settlementOrderId &&
        !hidden.has(record.orderId ?? '') &&
        !record.lines.some((l) => hidden.has(l.sourceId ?? '')) &&
        (record.deliveryMode === 'nextOrder' ||
          record.deliveryMode === 'standalone' ||
          record.deliveryMode === 'delivered'),
    )
    .sort((a, b) => a.date.localeCompare(b.date) || a.number.localeCompare(b.number, 'ru'))
  for (const record of pending) {
    const order = candidates.find(
      (candidate) =>
        candidate.clientId === record.clientId &&
        candidate.date >= record.date &&
        (!record.attachAfterCreatedAt || candidate.created >= record.attachAfterCreatedAt),
    )
    if (!order) continue
    record.settlementOrderId = order.id
    if (record.deliveryMode === 'nextOrder')
      order.includedReturnIds = [...(order.includedReturnIds ?? []), record.id]
  }
  return { orders: next, records: [...acts.values()] }
}
