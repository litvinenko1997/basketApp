import { z } from 'zod'
import { readGithubOrderQueue } from './readGithubOrderQueue'
import { replaceGithubOrderQueue } from './replaceGithubOrderQueue'
import { db } from '@/shared/db/db'

export async function deleteClientOrder(
  clientId: string,
  sessionId: string,
  requestId: string,
  scope: 'only' | 'following' = 'only',
) {
  if (!import.meta.env.DEV) {
    const queue = await readGithubOrderQueue()
    const current = queue.requests.find((request) => request.id === requestId)
    if (!current) throw Error('Заявка не найдена')
    const selected = scope === 'following' && current.seriesId
      ? queue.requests.filter(
          (request) =>
            request.seriesId === current.seriesId &&
            request.deliveryDate >= current.deliveryDate,
        )
      : [current]
    const deletedIds = new Set(selected.map((request) => request.id))
    await replaceGithubOrderQueue(
      queue.requests.filter((request) => !deletedIds.has(request.id)),
      [...new Set([...queue.deletedIds, ...deletedIds])],
    )
    await db.orders.bulkDelete([...deletedIds])
    return
  }
  const response = await fetch('/api/client-orders', {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ clientId, sessionId, requestId, scope }),
  })
  let result: unknown
  try {
    result = await response.json()
  } catch {
    throw Error('Сервис заявок вернул неверный ответ')
  }
  if (!response.ok) {
    const error = z.object({ error: z.string() }).safeParse(result)
    throw Error(error.success ? error.data.error : 'Не удалось удалить заявку')
  }
}
