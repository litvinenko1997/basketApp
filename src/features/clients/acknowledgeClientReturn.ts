import { portalFetch } from './portalFetch'
import { z } from 'zod'

export async function acknowledgeClientReturn(id: string) {
  const response = await portalFetch(true, '/api/client-returns', {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id }),
  })
  let result: unknown
  try {
    result = await response.json()
  } catch {
    throw Error('Сервис возвратов вернул неверный ответ')
  }
  if (!response.ok) {
    const error = z.object({ error: z.string() }).safeParse(result)
    throw Error(error.success ? error.data.error : 'Не удалось обработать заявку на возврат')
  }
}
