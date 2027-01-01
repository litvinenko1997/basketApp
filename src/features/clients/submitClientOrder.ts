import { portalFetch } from './portalFetch'
import { z } from 'zod'
import { ClientOrderRequest, ClientOrderSubmission } from '@/types/ClientOrderRequest'

export async function submitClientOrder(
  clientId: string,
  sessionId: string,
  items: { productId: string; qty: number }[],
  deliveryAddressId?: string,
  deliveryAddress?: string,
  deliveryDate?: string,
  repeatStep?: number,
  repeatUntil?: string,
  repeatWeekdays?: boolean,
) {
  ClientOrderSubmission.parse({
    clientId,
    sessionId,
    items,
    deliveryAddressId,
    deliveryAddress,
    deliveryDate,
    repeatStep,
    repeatUntil,
    repeatWeekdays,
  })


  const response = await portalFetch(false, '/api/client-orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      clientId,
      sessionId,
      items,
      deliveryAddressId,
      deliveryAddress,
      deliveryDate,
      repeatStep,
      repeatUntil,
      repeatWeekdays,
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
    throw Error(error.success ? error.data.error : 'Не удалось отправить заявку')
  }
  return z.object({ request: ClientOrderRequest }).strict().parse(result).request
}
