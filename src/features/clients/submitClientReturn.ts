import { portalFetch } from './portalFetch'
import { z } from 'zod'
import { ClientReturnRequest, ClientReturnSubmission } from '@/types/ClientReturnRequest'

export async function submitClientReturn(submission: ClientReturnSubmission) {
  const body = ClientReturnSubmission.parse(submission)
  const response = await portalFetch(false, '/api/client-returns', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  let result: unknown
  try {
    result = await response.json()
  } catch {
    throw Error('Сервис возвратов вернул неверный ответ')
  }
  if (!response.ok) {
    const error = z.object({ error: z.string() }).safeParse(result)
    throw Error(error.success ? error.data.error : 'Не удалось отправить заявку на возврат')
  }
  return z.object({ request: ClientReturnRequest }).strict().parse(result).request
}
