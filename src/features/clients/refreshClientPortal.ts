import type { ClientPortalData } from '@/types/ClientDatabase'
import { signOut } from '@/features/auth/signOut'
import { requestClientAccess } from './requestClientHistory'

export async function refreshClientPortal(
  identity: { clientId: string; sessionId: string },
  includeHistory: boolean,
  checking: { current: boolean },
  active: { current: boolean },
  setAccessVerified: (verified: boolean) => void,
  setHistory: (history: ClientPortalData) => void,
  setError: (error: string) => void,
) {
  if (checking.current) return
  checking.current = true
  try {
    const valid =
      (!import.meta.env.DEV && includeHistory) ||
      (await requestClientAccess(identity.clientId, identity.sessionId, false))
    if (!active.current) return
    if (typeof valid !== 'boolean') throw Error('Не удалось проверить доступ клиента')
    if (!valid) {
      signOut('Доступ клиента отозван')
      return
    }
    if (includeHistory) {
      const history = await requestClientAccess(identity.clientId, identity.sessionId, true)
      if (typeof history === 'boolean') throw Error('Не удалось загрузить историю клиента')
      if (!active.current) return
      setHistory(history)
    }
    setAccessVerified(true)
    setError('')
  } catch (error) {
    if (active.current && error instanceof Error && error.message === 'Доступ клиента отозван') {
      signOut('Доступ клиента отозван')
      return
    }
    if (active.current) {
      setAccessVerified(false)
      setError(
        error instanceof TypeError
          ? 'Проверьте интернет.'
          : error instanceof Error
            ? error.message
            : 'Не удалось проверить доступ клиента',
      )
      return false
    }
  } finally {
    checking.current = false
  }
}
