import { z } from 'zod'
import { ClientOrderEditSubmission, ClientOrderRequest } from '@/types/ClientOrderRequest'
import { readPublicOrderQueue } from './readPublicOrderQueue'
import { readGithubClientAccounts } from './readGithubClientAccounts'
import { writePublicFile } from './writePublicFile'

export async function updateClientOrder(
  clientId: string,
  sessionId: string,
  requestId: string,
  items: { productId: string; qty: number }[],
  deliveryAddressId?: string,
  deliveryAddress?: string,
  scope: 'only' | 'following' = 'only',
) {
  ClientOrderEditSubmission.parse({
    clientId,
    sessionId,
    requestId,
    items,
    deliveryAddressId,
    deliveryAddress,
    scope,
  })

  if (!import.meta.env.DEV) {
    const database = await readGithubClientAccounts()
    const token = database.publicToken
    if (!token)
      throw Error('Администратор не настроил публичный токен. Обратитесь к администратору.')

    const queue = await readPublicOrderQueue()
    const current = queue.requests.find((request) => request.id === requestId)
    if (!current) throw Error('Заявка не найдена')

    const requests = queue.requests.map((request) =>
      scope === 'following' &&
      current.seriesId &&
      request.seriesId === current.seriesId &&
      request.deliveryDate >= current.deliveryDate
        ? { ...request, items, deliveryAddressId, deliveryAddress }
        : request.id === requestId
          ? { ...request, items, deliveryAddressId, deliveryAddress }
          : request,
    )
    await writePublicFile(
      'client-order-requests.json',
      { requests, deletedIds: queue.deletedIds },
      token,
      'basket · изменение заявки',
    )
    return requests.find((request) => request.id === requestId)!
  }

  // DEV: локальный сервер
  const response = await fetch('/api/client-orders', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ clientId, sessionId, requestId, items, deliveryAddressId, deliveryAddress, scope }),
  })
  let result: unknown
  try {
    result = await response.json()
  } catch {
    throw Error('Сервис заявок вернул неверный ответ')
  }
  if (!response.ok) {
    const error = z.object({ error: z.string() }).safeParse(result)
    throw Error(error.success ? error.data.error : 'Не удалось изменить заявку')
  }
  return z.object({ request: ClientOrderRequest }).strict().parse(result).request
}
