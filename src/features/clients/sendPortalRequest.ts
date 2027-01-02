import { attempts, cache, draftCache, historyCache } from './portalCache'
import { portalFetch } from './portalFetch'
import { z } from 'zod'
import { ClientOrderRequest } from '@/types/ClientOrderRequest'
import { ClientReturnRequest } from '@/types/ClientReturnRequest'

export async function sendPortalRequest(
  path: '/api/client-orders' | '/api/client-returns',
  input: { clientId: string; sessionId: string },
  retry?: string,
) {
  const body = JSON.stringify(input)
  const session =
    'user:' + encodeURIComponent(input.clientId) + ':' + encodeURIComponent(input.sessionId)
  const prefix = session + path
  const hash = Array.from(
    new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(body))),
  ).join('.')
  const key = prefix + ':' + hash
  const nonce = await cache.transaction('rw', attempts, async () => {
    const existing = await attempts.get(key)
    if (retry && existing?.nonce !== retry) throw Error('Запись уже обработана')
    const legacy = await attempts.get(prefix)
    if (legacy?.body === body && !existing) {
      await attempts.put({ ...legacy, created: Date.now() }, key)
      await attempts.delete(prefix)
      return legacy.nonce
    }
    if (existing?.body === body) return existing.nonce
    const nonce = crypto.randomUUID()
    await attempts.put({ body, nonce, created: Date.now() }, key)
    return nonce
  })
  const response = await portalFetch(false, path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Idempotency-Key': nonce },
    body,
  }).catch(() => null)
  const result = await response?.json().catch(() => null)
  const parsed =
    path === '/api/client-orders'
      ? ClientOrderRequest.safeParse(result?.request)
      : ClientReturnRequest.safeParse(result?.request)
  if (!response?.ok || !parsed.success || parsed.data.clientId !== input.clientId) {
    const transient =
      !response ||
      response.status >= 500 ||
      response.status === 429 ||
      response.status === 408 ||
      response.ok
    const message =
      z.object({ error: z.string() }).safeParse(result).data?.error ||
      'Не удалось отправить заявку' + (response ? ' · HTTP ' + response.status : '')
    await cache.transaction('rw', attempts, async () => {
      const row = await attempts.get(key)
      if (row?.nonce !== nonce) return
      if (transient || retry || row.queued)
        await attempts.put({ ...row, queued: true, error: transient ? undefined : message }, key)
      else await attempts.delete(key)
    })
    if (transient)
      throw new QueuedRequest(
        'Сохранено в очереди на устройстве. После подключения отправим автоматически.',
      )
    throw Error(message)
  }
  const order = path === '/api/client-orders'
  const request = parsed.data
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
    if (draft && !retry)
      await draftCache.put(
        order
          ? { ...draft, note: '', repeatEnd: '', selected: {}, editingRequestId: '' }
          : { ...draft, returningOrderId: '', returnQuantities: {} },
        session,
      )
    await attempts.delete(key)
  })
  return request
}
export class QueuedRequest extends Error {}
