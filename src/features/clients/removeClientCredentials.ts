import { db } from '@/shared/db/db'
import { deleteClientAccount } from './deleteClientAccount'
import { getUserAccounts } from './getUserAccounts'
import { saveClientAccount } from './saveClientAccount'
import { saveClientDatabase } from './saveClientDatabase'

export async function removeClientCredentials(clientId: string) {
  const account = (await getUserAccounts()).find(
    (user) => user.role === 'user' && user.clientId === clientId,
  )
  const database = await deleteClientAccount(clientId, { preserveData: true })
  try {
    await db.transaction('rw', [db.orders, db.clients, db.invoices], async () => {
      const pendingOrders = await db.orders
        .where('clientId')
        .equals(clientId)
        .filter(
          (order) =>
            order.status === 'Черновик' &&
            order.comment === 'Заявка отправлена клиентом через личный кабинет',
        )
        .primaryKeys()
      await db.orders.bulkDelete(pendingOrders)
      await db.invoices.bulkDelete(pendingOrders)
      const updated = await db.clients.update(clientId, {
        portalLogin: undefined,
        portalPassword: undefined,
        portalCreatedAt: undefined,
      })
      if (!updated) throw Error('Клиент не найден')
    })
    if (!import.meta.env.DEV) window.dispatchEvent(new Event('basket:accounts'))
  } catch (error) {
    if (account?.role === 'user') await saveClientAccount(account)
    if (database) await saveClientDatabase(database)
    throw error
  }
}
