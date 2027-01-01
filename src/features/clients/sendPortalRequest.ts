import { attempts, cache, draftCache, historyCache } from './portalCache'
import { portalFetch } from './portalFetch'
import { z } from 'zod'
import { ClientOrderRequest } from '@/types/ClientOrderRequest'
import { ClientReturnRequest } from '@/types/ClientReturnRequest'

export async function sendPortalRequest(
  path: '/api/client-orders' | '/api/client-returns',
  input: { clientId: string; sessionId: string },
) {
  const body = JSON.stringify(input)
  const session =
    'user:' + encodeURIComponent(input.clientId) + ':' + encodeURIComponent(input.sessionId)
  const key = session + path
  const nonce = await cache.transaction('rw', attempts, async () => {
    const existing = await attempts.get(key)
    if (existing?.body === body) return existing.nonce
    const nonce = crypto.randomUUID()
    await attempts.put({ body, nonce }, key)
    return nonce
  })
  const response = await portalFetch(false, path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Idempotency-Key': nonce },
    body,
  }).catch(() => {
    throw Error('Отправка не подтверждена. Проверьте историю и повторите отправку, если заявки нет.')
  })
  const result = await response.json()
  if (!response.ok)
    throw Error(
      z.object({ error: z.string() }).safeParse(result).data?.error || 'Не удалось отправить заявку',
    )
  const order = path === '/api/client-orders'
  const request = order
    ? ClientOrderRequest.parse(result.request)
    : ClientReturnRequest.parse(result.request)
  if (request.clientId !== input.clientId) throw Error('Ошибка подтверждения заявки')
  await cache.transaction('rw', attempts, draftCache, historyCache, async () => {
    if ((await attempts.get(key))?.nonce !== nonce) return
    const history = await historyCache.get(session)
    if (history) {
      if ('orderId' in request) {
        if (!history.returnRequests.some((item) => item.id === request.id))
          history.returnRequests.push(request)
      } else if (
        !history.orders.some((item) => item.id === request.id) &&
        !history.requests.some((item) => item.id === request.id)
      )
        history.requests.push(request)
      await historyCache.put(history, session)
    }
    const draft = await draftCache.get(session)
    if (draft)
      await draftCache.put(
        order
          ? { ...draft, selected: {}, editingRequestId: '' }
          : { ...draft, returningOrderId: '', returnQuantities: {} },
        session,
      )
    await attempts.delete(key)
  })
  return request
}
