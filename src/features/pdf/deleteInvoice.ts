import { db } from '@/shared/db/db'
import type { Order } from '@/types/Order'
import { keepDeleted } from '@/features/removal/keepDeleted'
import { exportBackupJson } from '@/features/sync/exportBackupJson'
export async function deleteInvoice(order: Order) {
  await db.transaction('rw', db.tables, async () => {
    const current = await db.orders.get(order.id)
    if (
      !current ||
      current.clientId !== order.clientId ||
      current.number !== order.number ||
      current.invoiceDeleted
    )
      throw Error('Накладная уже удалена или изменилась')
    const before = await exportBackupJson()
    await db.invoices.delete(order.id)
    await db.orders.update(order.id, { invoiceDeleted: true, invoiceRestored: undefined })
    await keepDeleted(before, await exportBackupJson(), { kind: 'invoice', id: order.id })
  })
}
