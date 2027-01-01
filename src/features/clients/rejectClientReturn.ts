import { z } from 'zod'
import { portalFetch } from './portalFetch'

const responseSchema = z.object({ rejected: z.literal(true) })

export async function rejectClientReturn(id: string, reason: string) {
  const response = await portalFetch(true, '/api/client-returns', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id, reason }),
  })
  let result: unknown
  try {
    result = await response.json()
  } catch {
    throw Error('Сервис возвратов вернул неверный ответ')
  }
  if (!response.ok) {
    const error = z.object({ error: z.string() }).safeParse(result)
    throw Error(error.success ? error.data.error : 'Не удалось отклонить заявку на возврат')
  }
  if (!responseSchema.safeParse(result).success) throw Error('Сервис возвратов вернул неверный ответ')
}
