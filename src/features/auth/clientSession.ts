import type { ClientAccount } from '@/types/UserAccount'

export function createClientSession(account: ClientAccount) {
  const sessionId = account.sessionId ?? account.createdAt
  return `user:${encodeURIComponent(account.clientId)}:${encodeURIComponent(sessionId)}`
}
