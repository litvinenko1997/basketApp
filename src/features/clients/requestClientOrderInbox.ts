import { z } from 'zod'
import { ClientOrderRequest } from '@/types/ClientOrderRequest'
import { expandGithubOrderSeries } from './expandGithubOrderSeries'
import { readPublicOrderQueue } from './readPublicOrderQueue'

export async function requestClientOrderInbox() {
  if (!import.meta.env.DEV) {
    const queue = await expandGithubOrderSeries()
    const full = await readPublicOrderQueue()
    return {
      requests: queue,
      deletedIds: full.deletedIds,
    }
  }
  const response = await fetch('/api/client-orders', { cache: 'no-store' })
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
      requests: z.array(ClientOrderRequest),
      deletedIds: z.array(z.uuid()).optional().default([]),
    })
    .strict()
    .parse(result)
}
