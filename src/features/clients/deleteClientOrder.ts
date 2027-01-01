import { portalFetch } from './portalFetch'
import { z } from 'zod'

export async function deleteClientOrder(
  clientId: string,
  sessionId: string,
  requestId: string,
  scope: 'only' | 'following' = 'only',
) {

  const response = await portalFetch(false, '/api/client-orders', {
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
