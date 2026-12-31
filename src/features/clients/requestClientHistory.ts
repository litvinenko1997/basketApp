import { z } from 'zod'
import { ClientPortalData } from '@/types/ClientDatabase'
import { getDevice } from '@/shared/db/getDevice'
import { readSnapshot } from '@/features/sync/readSnapshot'
import { requestClientOrderInbox } from './requestClientOrderInbox'
import { readGithubClientAccounts } from './readGithubClientAccounts'
import { db } from '@/shared/db/db'

export async function requestClientAccess(clientId: string, sessionId: string, includeHistory: boolean) {
  if (!import.meta.env.DEV) {
    if (!clientId || !sessionId) throw Error('Не удалось проверить доступ клиента')
    if (!includeHistory) {
      const accounts = await readGithubClientAccounts()
      const account = accounts.users.find(
        (user) => user.role === 'user' && user.clientId === clientId,
      )
      if (!account) return false
      return (
        account.role === 'user' &&
        (account.sessionId ?? account.createdAt) === sessionId
      )
    }
    const device = await getDevice()
    const snapshot = await readSnapshot(device)
    const queue = await requestClientOrderInbox()
    const deletedIds = new Set(queue.deletedIds)
    const client = snapshot.clients.find((item) => item.id === clientId)
    const localOrders = await db.orders
      .where('clientId')
      .equals(clientId)
      .filter((order) => !deletedIds.has(order.id))
      .toArray()
    const orderById = new Map([
      ...snapshot.orders
        .filter((order) => order.clientId === clientId)
        .map((order) => [order.id, order] as const),
      ...localOrders.map((order) => [order.id, order] as const),
    ])
    const orders = [...orderById.values()].sort((a, b) =>
      b.created.localeCompare(a.created),
    )
    const data = ClientPortalData.parse({
      clientId,
      client: client
        ? {
            id: client.id,
            name: client.name,
            outlet: client.outlet,
            address: client.address,
            addresses: client.addresses ?? [],
            contact: client.contact,
            phone: client.phone,
            kind: client.kind,
            exchange: typeof client.exchange === 'boolean' ? client.exchange : undefined,
          }
        : undefined,
      adminPhone: snapshot.settings.phone ?? '',
      minimumOrder: snapshot.settings.minimumOrder,
      products: snapshot.products,
      orders,
      returns: snapshot.returns.filter((record) => record.clientId === clientId),
      requests: queue.requests.filter((request) => request.clientId === clientId),
      returnRequests: [],
    })
    return data
  }
  const path = includeHistory ? '/api/client-data' : '/api/client-session'
  const response = await fetch(path + '?' + new URLSearchParams({ clientId, sessionId }).toString(), {
    cache: 'no-store',
  })
  let result: unknown
  try {
    result = await response.json()
  } catch {
    throw Error('Локальная база клиента вернула неверный ответ')
  }
  if (!response.ok) {
    const error = z.object({ error: z.string() }).safeParse(result)
    throw Error(error.success ? error.data.error : 'Не удалось проверить доступ клиента')
  }
  if (!includeHistory) return z.object({ active: z.boolean() }).strict().parse(result).active
  const data = ClientPortalData.parse(result)
  if (data.clientId !== clientId) throw Error('Загружены данные другого клиента')
  return data
}
