import { z } from 'zod'
import { ClientOrderRequest, ClientOrderSubmission } from '@/types/ClientOrderRequest'
import { readGithubOrderQueue } from './readGithubOrderQueue'
import { replaceGithubOrderQueue } from './replaceGithubOrderQueue'
import { orderDeliveryDate } from '@/shared/lib/orderDeliveryDate'
import { getDevice } from '@/shared/db/getDevice'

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
  const submission = ClientOrderSubmission.parse({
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
    const device = await getDevice()
    if (!device.token)
      throw Error(
        'Для демо-отправки заявки откройте приложение в браузере администратора и сохраните PAT.',
      )
    const queue = await readGithubOrderQueue()
    const seriesId =
      repeatUntil ? crypto.randomUUID() : undefined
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
    await replaceGithubOrderQueue(
      [...queue.requests, request],
      queue.deletedIds,
    )
    return request
  }
  const response = await fetch('/api/client-orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(submission),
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
