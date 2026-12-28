import { shipmentDay } from '@/entities/orders/shipmentDay'
import { db } from '@/shared/db/db'
import { profile } from '@/shared/db/profile'
export async function readData() {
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
  return {
    clients,
    products,
    orders,
    returns,
    settings: settings?.id === 'profile' ? settings : profile,
    syncLogs,
  }
}
