import { Discussion } from '@/types/Discussion'
import { portalFetch } from './portalFetch'
import { z } from 'zod'
import { ClientOrderRequest } from '@/types/ClientOrderRequest'

export async function requestClientOrderInbox() {
  const response = await portalFetch(true, '/api/client-orders', { cache: 'no-store' })
  let result: unknown
  try {
    result = await response.json()
  } catch {
    throw Error('Очередь клиентских заявок вернула неверный ответ')
  }
  if (!response.ok) {
    const error = z.object({ error: z.string() }).safeParse(result)
    throw Error(error.success ? error.data.error : 'Не удалось получить заявки клиентов')
  }
  return z
    .object({
      discussions: z.array(Discussion).optional(),
      requests: z.array(ClientOrderRequest),
      deletedIds: z.array(z.uuid()).optional().default([]),
    })
    .strict()
    .parse(result)
}
