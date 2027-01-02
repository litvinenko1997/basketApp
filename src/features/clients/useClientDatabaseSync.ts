import { useEffect, useRef, useState } from 'react'
import { notify } from '@/shared/lib/notify'
import type { Data } from '@/types/Data'
import { publishClientData, PublicationConflict } from './publishClientData'
import { getUserAccounts } from './getUserAccounts'

export function useClientDatabaseSync(
  enabled: boolean,
  data: Pick<Data, 'clients' | 'products' | 'orders' | 'returns' | 'settings'> | null,
) {
  const [revision, refresh] = useState(0)
  const saved = useRef(new Map<string, string>())
  const pending = useRef(Promise.resolve())
  const accounts = useRef<Awaited<ReturnType<typeof getUserAccounts>> | undefined>(undefined)
  useEffect(() => {
    const abort = new AbortController()
    window.addEventListener(
      'basket:accounts',
      () => {
        accounts.current = undefined
        saved.current.clear()
        refresh((n) => n + 1)
      },
      { signal: abort.signal },
    )
    return () => abort.abort()
  }, [])
  useEffect(() => {
    if (!enabled || !data) {
      accounts.current = undefined
      return
    }
    let active = true
    let timer: ReturnType<typeof setTimeout>
    pending.current = pending.current
      .then(async () => {
        if (!active) return
        const users =
          accounts.current && !import.meta.env.DEV ? accounts.current : await getUserAccounts()
        if (!active) return
        accounts.current = users
        await publishClientData(data, users, saved.current)
        localStorage.setItem('basket.lastPublish', new Date().toISOString())
        localStorage.removeItem('basket.publishError')
        window.dispatchEvent(new Event('basket:publication'))
      })
      .catch((error: unknown) => {
        if (!active) return
        accounts.current = undefined
        const repeated =
          error instanceof Error && localStorage.getItem('basket.publishError') === error.message
        localStorage.setItem(
          'basket.publishError',
          error instanceof Error ? error.message : 'Сбой синхронизации',
        )
        window.dispatchEvent(new Event('basket:publication'))
        if (!repeated)
          notify(
            (error instanceof PublicationConflict ? '' : 'Не удалось обновить кабинет клиента. ') +
              (error instanceof Error ? error.message : 'Ошибка связи'),
            true,
          )
        if (error instanceof PublicationConflict) return
        timer = setTimeout(() => refresh((n) => n + 1), 60000)
      })
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [data, enabled, revision])
}
