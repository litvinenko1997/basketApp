import { z } from 'zod'
import { readPublicOrderQueue } from './readPublicOrderQueue'
import { readGithubClientAccounts } from './readGithubClientAccounts'
import { writePublicFile } from './writePublicFile'
import { db } from '@/shared/db/db'

export async function deleteClientOrder(
  clientId: string,
  sessionId: string,
  requestId: string,
  scope: 'only' | 'following' = 'only',
) {
  if (!import.meta.env.DEV) {
    const database = await readGithubClientAccounts()
    const token = database.publicToken
    if (!token)
      throw Error('Администратор не настроил публичный токен. Обратитесь к администратору.')

    const queue = await readPublicOrderQueue()
    const current = queue.requests.find((request) => request.id === requestId)
    if (!current) throw Error('Заявка не найдена')

    const selected =
      scope === 'following' && current.seriesId
        ? queue.requests.filter(
            (request) =>
              request.seriesId === current.seriesId &&
              request.deliveryDate >= current.deliveryDate,
          )
        : [current]

    const deletedIds = new Set(selected.map((request) => request.id))
    const mergedDeletedIds = [...new Set([...(queue.deletedIds ?? []), ...deletedIds])]

    await writePublicFile(
      'client-order-requests.json',
      {
        requests: queue.requests.filter((request) => !deletedIds.has(request.id)),
        deletedIds: mergedDeletedIds,
      },
      token,
      'basket · удаление заявки',
    )
    await db.orders.bulkDelete([...deletedIds])
    return
  }

  // DEV: локальный сервер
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
