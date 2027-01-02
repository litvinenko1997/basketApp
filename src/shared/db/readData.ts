import { shipmentDay } from '@/entities/orders/shipmentDay'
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
  return {
    clients,
    products,
    orders: orders.filter((o) => !deleted.has(o.id)),
    returns: returns.filter((r) => !r.lines.some((l) => l.sourceId && deleted.has(l.sourceId))),
    settings: settings?.id === 'profile' ? settings : profile,
    syncLogs,
  }
}
