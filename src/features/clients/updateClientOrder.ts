import { portalFetch } from './portalFetch'
import { z } from 'zod'
import { ClientOrderEditSubmission, ClientOrderRequest } from '@/types/ClientOrderRequest'

export async function updateClientOrder(
  clientId: string,
  sessionId: string,
  requestId: string,
  items: { productId: string; qty: number }[],
  deliveryAddressId?: string,
  deliveryAddress?: string,
  scope: 'only' | 'following' = 'only',
  note?: string,
) {
  ClientOrderEditSubmission.parse({
    clientId,
    sessionId,
    requestId,
    items,
    note,
    deliveryAddressId,
    deliveryAddress,
    scope,
  })

  const response = await portalFetch(false, '/api/client-orders', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      clientId,
      sessionId,
      requestId,
      items,
      note,
      deliveryAddressId,
      deliveryAddress,
      scope,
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
    throw Error(error.success ? error.data.error : 'Не удалось изменить заявку')
  }
  return z.object({ request: ClientOrderRequest }).strict().parse(result).request
}
