import { db } from '@/shared/db/db'
import type { Order } from '@/types/Order'
export async function deleteInvoice(order: Order) {
  await db.transaction('rw', db.orders, db.invoices, async () => {
    const current = await db.orders.get(order.id)
    if (
      !current ||
      current.clientId !== order.clientId ||
      current.number !== order.number ||
      current.invoiceDeleted
    )
      throw Error('Накладная уже удалена или изменилась')
    await db.invoices.delete(order.id)
    await db.orders.update(order.id, { invoiceDeleted: true })
  })
}
