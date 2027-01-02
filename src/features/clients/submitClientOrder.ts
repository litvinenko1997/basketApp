import { sendPortalRequest } from './sendPortalRequest'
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
  note?: string,
) {
  const body = ClientOrderSubmission.parse({
    clientId,
    sessionId,
    items,
    note,
    deliveryAddressId,
    deliveryAddress,
    deliveryDate,
    repeatStep,
    repeatUntil,
    repeatWeekdays,
  })

  return ClientOrderRequest.parse(await sendPortalRequest('/api/client-orders', body))
}
