import { db } from '@/shared/db/db'
import { deleteClientAccount } from './deleteClientAccount'
import { getUserAccounts } from './getUserAccounts'
import { saveClientAccount } from './saveClientAccount'
import { saveClientDatabase } from './saveClientDatabase'
import { readPublicOrderQueue } from './readPublicOrderQueue'
import { readGithubClientAccounts } from './readGithubClientAccounts'
import { writePublicFile } from './writePublicFile'

export async function removeClientCredentials(clientId: string) {
  const account = (await getUserAccounts()).find(
    (user) => user.role === 'user' && user.clientId === clientId,
  )
  const database = await deleteClientAccount(clientId, { preserveData: true })
  try {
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
    if (!import.meta.env.DEV) {
      const { publicToken } = await readGithubClientAccounts()
      if (publicToken) {
        const queue = await readPublicOrderQueue()
        await writePublicFile(
          'client-order-requests.json',
          {
            requests: queue.requests.filter((request) => request.clientId !== clientId),
            deletedIds: queue.deletedIds,
          },
          publicToken,
          'basket · отзыв доступа клиента',
        )
      }
    }
    const updated = await db.clients.update(clientId, {
      portalLogin: undefined,
      portalPassword: undefined,
      portalCreatedAt: undefined,
    })
    if (!updated) throw Error('Клиент не найден')
  } catch (error) {
    if (account?.role === 'user') await saveClientAccount(account)
    if (database) await saveClientDatabase(database)
    throw error
  }
}
