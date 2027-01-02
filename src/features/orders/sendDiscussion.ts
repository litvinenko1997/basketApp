import { portalFetch } from '@/features/clients/portalFetch'
import type { Order } from '@/types/Order'
import type { Discussion } from '@/types/Discussion'
export async function sendDiscussion(
  order: Order,
  kind: Discussion['kind'],
  text: string,
  sessionId?: string,
  reply?: { id: string; answer: 'yes' | 'no' },
) {
  const response = await portalFetch(
    !sessionId,
    '/api/discussion' + (import.meta.env.DEV && !sessionId ? '?admin=1' : ''),
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        orderId: order.id,
        clientId: order.clientId,
        sessionId,
        kind,
        text,
        ...reply,
      }),
    },
  )
  if (!response.ok) throw Error((await response.json()).error || 'Не удалось отправить')
}
