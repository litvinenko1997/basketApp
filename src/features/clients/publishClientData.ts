import { ClientDatabase } from '@/types/ClientDatabase'
import type { Data } from '@/types/Data'
import { minimumFor } from '@/entities/orders/minimumFor'
import { getUserAccounts } from './getUserAccounts'
import { saveClientDatabase } from './saveClientDatabase'

export async function publishClientData(
  data: Pick<Data, 'clients' | 'products' | 'orders' | 'returns' | 'settings'>,
  publish: boolean,
  saved?: Map<string, string>,
) {
  const accounts = await getUserAccounts()

  const clients = new Map(data.clients.map((client) => [client.id, client]))
  const orders = new Map<string, typeof data.orders>()
  const returns = new Map<string, typeof data.returns>()
  for (const order of data.orders) {
    const rows = orders.get(order.clientId) ?? []
    rows.push(order)
    orders.set(order.clientId, rows)
  }
  for (const record of data.returns) {
    const rows = returns.get(record.clientId) ?? []
    rows.push(record)
    returns.set(record.clientId, rows)
  }
  for (const account of accounts)
    if (account.role === 'user') {
      const client = clients.get(account.clientId)
      if (!client) continue
      const database = ClientDatabase.parse({
        clientId: account.clientId,
        account,
        client,
        adminPhone: data.settings.phone ?? '',
        minimumOrder: minimumFor(data.settings, client),
        products: data.products.filter((product) => product.active),
        orders: !publish && !import.meta.env.DEV ? [] : (orders.get(account.clientId) ?? []),
        returns: !publish && !import.meta.env.DEV ? [] : (returns.get(account.clientId) ?? []),
      })
      const signature = JSON.stringify(database)

      if (saved?.get(account.clientId) === signature) continue
      await saveClientDatabase(database, publish)
      saved?.set(account.clientId, signature)
    }
}
