import { historyCache } from './portalCache'
import { portalEvents } from './portalEvents'
import { useEffect, useState } from 'react'
import type { ClientPortalData } from '@/types/ClientDatabase'
import { parseClientSession } from '@/features/auth/parseClientSession'
import { signOut } from '@/features/auth/signOut'
import { refreshClientPortal } from './refreshClientPortal'

export function useClientPortalHistory() {
  const session = localStorage.getItem('basket.session') ?? ''
  const [history, setHistory] = useState<ClientPortalData | null>(null)
  const [accessVerified, setAccessVerified] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const identity = parseClientSession(session)
    if (!identity) {
      signOut()
      return
    }

    const active = { current: true }
    void historyCache
      .get(session)
      .then((cached) => {
        if (active.current && cached?.clientId === identity.clientId)
          setHistory((current) => current ?? cached)
      })
      .catch(() => undefined)
    if (!navigator.onLine) setError('Нет подключения к интернету.')
    const checking = { current: false }
    if (!import.meta.env.DEV) {
      const stop = portalEvents(identity, () =>
        refreshClientPortal(identity, true, checking, active, setAccessVerified, setHistory, setError),
      )
      return () => {
        active.current = false
        stop()
      }
    }
    const abort = new AbortController()
    void refreshClientPortal(identity, true, checking, active, setAccessVerified, setHistory, setError)
    const accessTimer = setInterval(
      () =>
        void refreshClientPortal(
          identity,
          false,
          checking,
          active,
          setAccessVerified,
          setHistory,
          setError,
        ),
      1000,
    )
    const historyTimer = setInterval(
      () =>
        void refreshClientPortal(
          identity,
          true,
          checking,
          active,
          setAccessVerified,
          setHistory,
          setError,
        ),
      15000,
    )
    window.addEventListener(
      'focus',
      () =>
        void refreshClientPortal(
          identity,
          true,
          checking,
          active,
          setAccessVerified,
          setHistory,
          setError,
        ),
      { signal: abort.signal },
    )
    return () => {
      active.current = false
      abort.abort()
      clearInterval(accessTimer)
      clearInterval(historyTimer)
    }
  }, [session])

  useEffect(() => {
    if (history && parseClientSession(session)?.clientId === history.clientId)
      void historyCache
        .put(history, session)
        .catch(() => setError('Не удалось сохранить копию истории на устройстве'))
  }, [session, history])
  return { history, accessVerified, error, identity: parseClientSession(session) }
}
