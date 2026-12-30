import { z } from 'zod'

export async function deleteClientOrder(
  clientId: string,
  sessionId: string,
  requestId: string,
) {
  const response = await fetch('/api/client-orders', {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ clientId, sessionId, requestId }),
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
