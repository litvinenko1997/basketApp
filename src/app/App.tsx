import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { readData } from '@/shared/db/readData'
import { dataContext } from '@/shared/db/dataContext'
import { useNightlyBackup } from '@/features/sync/useNightlyBackup'
import { Login } from '@/pages/Login'
import { Shell } from '@/app/Shell'
import { Toast } from '@/shared/ui/Toast'
import { day } from '@/shared/lib/day'
export function App() {
  const [logged, setLogged] = useState(localStorage.getItem('basket.session') === 'admin')
  const [today, setToday] = useState(day())
  const [online, setOnline] = useState(navigator.onLine)
  useNightlyBackup()
  useEffect(() => {
    const abort = new AbortController()
    for (const event of ['basket:auth', 'storage'])
      window.addEventListener(
        event,
        () => setLogged(localStorage.getItem('basket.session') === 'admin'),
        { signal: abort.signal },
      )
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
  const data = useLiveQuery(async () => (logged ? readData() : null), [logged])
  return (
    <>
      {!logged ? (
        <Login />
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
