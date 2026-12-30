import { z } from 'zod'
import { ClientOrderEditSubmission, ClientOrderRequest } from '@/types/ClientOrderRequest'
import { readGithubOrderQueue } from './readGithubOrderQueue'
import { replaceGithubOrderQueue } from './replaceGithubOrderQueue'

export async function updateClientOrder(
  clientId: string,
  sessionId: string,
  requestId: string,
  items: { productId: string; qty: number }[],
  deliveryAddressId?: string,
  deliveryAddress?: string,
  scope: 'only' | 'following' = 'only',
) {
  const submission = ClientOrderEditSubmission.parse({
    clientId,
    sessionId,
    requestId,
    items,
    deliveryAddressId,
    deliveryAddress,
    scope,
  })
  if (!import.meta.env.DEV) {
    const queue = await readGithubOrderQueue()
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
    await replaceGithubOrderQueue(requests, queue.deletedIds)
    return requests.find((request) => request.id === requestId)!
  }
  const response = await fetch('/api/client-orders', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(submission),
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
