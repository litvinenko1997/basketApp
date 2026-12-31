import { z } from 'zod'
import { ClientOrderRequest, ClientOrderSubmission } from '@/types/ClientOrderRequest'
import { writePublicOrderQueue } from './writePublicOrderQueue'
import { orderDeliveryDate } from '@/shared/lib/orderDeliveryDate'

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

  if (!import.meta.env.DEV) {
    const seriesId = repeatUntil ? crypto.randomUUID() : undefined
    const request = ClientOrderRequest.parse({
      id: crypto.randomUUID(),
      clientId,
      createdAt: new Date().toISOString(),
      deliveryDate: deliveryDate ?? orderDeliveryDate(),
      items,
      deliveryAddressId,
      deliveryAddress,
      seriesId,
      repeatStep,
      repeatUntil,
      repeatWeekdays,
    })
    await writePublicOrderQueue([request])
    return request
  }

  // DEV: локальный сервер
  const response = await fetch('/api/client-orders', {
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
