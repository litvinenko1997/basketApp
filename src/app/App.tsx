import { getDevice } from '@/shared/db/getDevice'
import { useVisitPush } from '@/features/clients/useVisitPush'
import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { usePortalConnection } from '@/features/clients/usePortalConnection'
import { readData } from '@/shared/db/readData'
import { dataContext } from '@/shared/db/dataContext'
import { useNightlyBackup } from '@/features/sync/useNightlyBackup'
import { Login } from '@/pages/Login'
import { Shell } from '@/app/Shell'
import { Toast } from '@/shared/ui/Toast'
import { day } from '@/shared/lib/day'
import { ClientPortal } from '@/pages/ClientPortal'
import { useClientDatabaseSync } from '@/features/clients/useClientDatabaseSync'
import { useClientOrderInbox } from '@/features/clients/useClientOrderInbox'
import { usePwaUpdate } from '@/features/sync/usePwaUpdate'
export function App() {
  const [session, setSession] = useState(localStorage.getItem('basket.session') ?? '')
  const [today, setToday] = useState(day())
  const [online, setOnline] = useState(navigator.onLine)
  const activated = useLiveQuery(
    async () =>
      session === 'admin' &&
      (import.meta.env.DEV ? !!(await getDevice()).digest : !!(await getDevice()).adminSession),
    [session],
  )
  const admin = session === 'admin' && activated === true
  usePwaUpdate(true)
  useNightlyBackup(admin)
  useEffect(() => {
    const abort = new AbortController()
    for (const event of ['basket:auth', 'storage'])
      window.addEventListener(event, () => setSession(localStorage.getItem('basket.session') ?? ''), {
        signal: abort.signal,
      })
    for (const event of ['online', 'offline', 'focus', 'pageshow'])
      window.addEventListener(
        event,
        () => {
          setOnline(navigator.onLine)
          setToday(day())
        },
        { signal: abort.signal },
      )
    const timer = setInterval(() => setToday(day()), 15000)
    return () => {
      abort.abort()
      clearInterval(timer)
    }
  }, [])
  const data = useLiveQuery(async () => (admin ? readData() : null), [admin])
  const key = usePortalConnection(admin && online)
  const sync = admin && (import.meta.env.DEV || (!!key && online))
  useVisitPush(sync, data)
  useClientDatabaseSync(sync, data ?? null)
  useClientOrderInbox(sync, key, data ?? null)
  return (
    <>
      {session === 'admin' && activated === undefined ? (
        <div className="loading">Загрузка…</div>
      ) : !admin && !session.startsWith('user:') ? (
        <Login />
      ) : session.startsWith('user:') ? (
        <ClientPortal key={session} />
      ) : data ? (
        <dataContext.Provider value={{ ...data, today, online }}>
          <Shell />
        </dataContext.Provider>
      ) : (
        <div className="loading">Загрузка basket…</div>
      )}
      <Toast />
      <div className="busy" aria-hidden="true" />
    </>
  )
}
