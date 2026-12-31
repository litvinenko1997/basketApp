import { z } from 'zod'
import { ClientPortalData } from '@/types/ClientDatabase'
import { readGithubClientAccounts } from './readGithubClientAccounts'
import { readPublicFile } from './readPublicFile'
import { readPublicOrderQueue } from './readPublicOrderQueue'
import { Product } from '@/types/Product'
import { Order } from '@/types/Order'
import { ReturnRecord } from '@/types/ReturnRecord'
import { ClientPortalProfile } from '@/types/Client'

/** Схема публичного снапшота, публикуемого writeBackup */
const ClientSnapshot = z.object({
  exportedAt: z.iso.datetime().optional(),
  adminPhone: z.string().optional(),
  minimumOrder: z.number().nonnegative().optional(),
  products: z.array(Product),
  orders: z.array(Order),
  returns: z.array(ReturnRecord),
  clients: z.array(ClientPortalProfile),
})

export async function requestClientAccess(clientId: string, sessionId: string, includeHistory: boolean) {
  if (!import.meta.env.DEV) {
    if (!clientId || !sessionId) throw Error('Не удалось проверить доступ клиента')

    // Всегда проверяем сессию через публичный client-accounts.json (без PAT)
    const accounts = await readGithubClientAccounts()
    const account = accounts.users.find(
      (user) => user.role === 'user' && user.clientId === clientId,
    )
    if (!account || account.role !== 'user') return false
    const valid = (account.sessionId ?? account.createdAt) === sessionId
    if (!valid) return false

    if (!includeHistory) return true

    // Читаем снапшот из публичного репо без PAT
    const rawSnapshot = await readPublicFile('client-snapshot.json')
    if (!rawSnapshot)
      throw Error(
        'Данные каталога ещё не опубликованы. Администратор должен выполнить выгрузку бэкапа.',
      )
    const snapshot = ClientSnapshot.parse(rawSnapshot)

    // Читаем очередь заявок из публичного репо без PAT
    const queue = await readPublicOrderQueue()
    const deletedIds = new Set(queue.deletedIds)

    const client = snapshot.clients.find((item) => item.id === clientId)
    const orders = snapshot.orders
      .filter((order) => order.clientId === clientId && !deletedIds.has(order.id))
      .sort((a, b) => b.created.localeCompare(a.created))

    const data = ClientPortalData.parse({
      clientId,
      client: client ?? undefined,
      adminPhone: snapshot.adminPhone ?? '',
      minimumOrder: snapshot.minimumOrder,
      products: snapshot.products,
      orders,
      returns: snapshot.returns.filter((record) => record.clientId === clientId),
      requests: queue.requests.filter(
        (request) => request.clientId === clientId && !deletedIds.has(request.id),
      ),
      returnRequests: [],
    })
    return data
  }

  // DEV: локальный сервер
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
