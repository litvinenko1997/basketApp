import { useEffect, useRef, useState } from 'react'
import type { ClientPortalData } from '@/types/ClientDatabase'
import { parseClientSession } from '@/features/auth/parseClientSession'
import { signOut } from '@/features/auth/signOut'
import { refreshClientPortal } from './refreshClientPortal'

export function useClientPortalHistory() {
  const session = localStorage.getItem('basket.session') ?? ''
  const [history, setHistory] = useState<ClientPortalData | null>(null)
  const [accessVerified, setAccessVerified] = useState(false)
  const [error, setError] = useState('')
  const checking = useRef(false)

  useEffect(() => {
    const identity = parseClientSession(session)
    if (!identity) {
      signOut()
      return
    }

    const active = { current: true }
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
      import.meta.env.DEV ? 1000 : 60000,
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
      import.meta.env.DEV ? 15000 : 30000,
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

  return { history, accessVerified, error, identity: parseClientSession(session) }
}
