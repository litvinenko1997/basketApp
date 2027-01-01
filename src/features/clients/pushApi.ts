import { portalFetch } from './portalFetch'
import { parseClientSession } from '@/features/auth/parseClientSession'
export async function pushApi(method: string, body?: object) {
  const session = localStorage.getItem('basket.session') || ''
  const identity = parseClientSession(session)
  if (!identity && session !== 'admin') throw Error('Требуется вход')
  const headers = new Headers({ 'Content-Type': 'application/json' })
  if (identity) {
    headers.set('Authorization', 'Bearer ' + identity.sessionId)
    headers.set('X-Client-Id', encodeURIComponent(identity.clientId))
  }
  const res = await portalFetch(!identity, '/api/push', { method, headers, body: JSON.stringify(body) })
  const result = await res.json().catch(() => ({}))
  if (!res.ok) throw Error(result.error || 'Не удалось настроить уведомления')
  return result as { publicKey: string }
}
