import { db } from '@/shared/db/db'
import type { ClientOrderRequest } from '@/types/ClientOrderRequest'
import { portalFetch } from './portalFetch'
import { z } from 'zod'
export async function acknowledgeClientOrder(id: string, expected?: ClientOrderRequest) {
  const order = expected && !import.meta.env.DEV ? await db.orders.get(id) : undefined
  const response = await portalFetch(true, '/api/client-orders', {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      id,
      draft: order?.status === 'Черновик' ? order : undefined,
      expected: import.meta.env.DEV ? undefined : expected,
    }),
  })
  let result: unknown
  try {
    result = await response.json()
  } catch {
    throw Error('Сервис заявок вернул неверный ответ')
  }
  if (!response.ok) {
    const error = z.object({ error: z.string() }).safeParse(result)
    throw Error(error.success ? error.data.error : 'Не удалось обработать заявку клиента')
  }
}
