import { shipmentDay } from '@/entities/orders/shipmentDay'
import { reconcileReturnCredits } from '@/entities/returns/reconcileReturnCredits'
import { allocateCredits } from '@/entities/orders/allocateCredits'
import { db } from '@/shared/db/db'
import { profile } from '@/shared/db/profile'
export async function readData(includeDeleted = false) {
  const [clients, products, orders, returns, settings, syncLogs] = await Promise.all([
    db.clients.orderBy('name').toArray(),
    db.products.orderBy('sku').toArray(),
    db.orders.orderBy('date').reverse().toArray(),
    db.returns.orderBy('date').reverse().toArray(),
    db.settings.get('profile'),
    db.syncLogs.orderBy('time').reverse().toArray(),
  ])
  orders.sort(
    (a, b) =>
      (shipmentDay(b) ?? b.date).localeCompare(shipmentDay(a) ?? a.date) ||
      b.created.localeCompare(a.created),
  )
  const deleted = new Set(orders.filter((o) => !includeDeleted && o.invoiceDeleted).map((o) => o.id))
  // Older versions only hid an invoice. Do not publish its credits or transfers.
  const visibleReturns = returns.filter(
    (r) =>
      !deleted.has(r.orderId ?? '') &&
      !deleted.has(r.settlementOrderId ?? '') &&
      !r.lines.some((l) => deleted.has(l.sourceId ?? '')),
  )
  const visibleIds = new Set(visibleReturns.map((r) => r.id))
  const affected = new Set(orders.filter((o) => deleted.has(o.id)).map((o) => o.clientId))
  const visibleOrders = deleted.size
    ? allocateCredits(
        reconcileReturnCredits(
          orders
            .filter((o) => affected.has(o.clientId) && !deleted.has(o.id))
            .map((o) => {
              if (!o.includedReturnIds) return o
              const includedReturnIds = o.includedReturnIds.filter((id) => visibleIds.has(id))
              return {
                ...o,
                includedReturnIds: includedReturnIds.length ? includedReturnIds : undefined,
              }
            }),
          visibleReturns,
        ),
      )
    : orders
  const restored = new Map(visibleOrders.map((o) => [o.id, o]))
  return {
    clients,
    products,
    orders: deleted.size
      ? orders.filter((o) => !deleted.has(o.id)).map((o) => restored.get(o.id) ?? o)
      : orders,
    returns: visibleReturns,
    settings: settings?.id === 'profile' ? settings : profile,
    syncLogs,
  }
}
