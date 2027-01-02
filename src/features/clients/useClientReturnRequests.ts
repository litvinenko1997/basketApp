import { useEffect, useState } from 'react'
import type { ClientReturnRequest } from '@/types/ClientReturnRequest'
import { requestClientReturnInbox } from './requestClientReturnInbox'

export function useClientReturnRequests(enabled = true) {
  const [requests, setRequests] = useState<ClientReturnRequest[]>([])
  const [error, setError] = useState('')
  useEffect(() => {
    if (!enabled) return
    let active = true,
      version = 0
    let retry: ReturnType<typeof setTimeout> | undefined
    let failures = 0
    const { refresh } = {
      refresh: () => {
        clearTimeout(retry)
        const current = ++version
        void requestClientReturnInbox()
          .then((next) => {
            if (active && current === version) {
              failures = 0
              setRequests(next)
              setError('')
            }
          })
          .catch((cause: unknown) => {
            if (!active || current !== version) return
            if (!import.meta.env.DEV && navigator.onLine && failures < 4)
              retry = setTimeout(refresh, 3000 * 2 ** failures++)
            setError(cause instanceof Error ? cause.message : 'Не удалось получить заявки на возврат')
          })
      },
    }
    const abort = new AbortController()
    window.addEventListener('online', refresh, { signal: abort.signal })
    document.addEventListener(
      'visibilitychange',
      () => {
        if (!document.hidden && navigator.onLine) refresh()
      },
      { signal: abort.signal },
    )
    refresh()
    const timer = import.meta.env.DEV ? window.setInterval(refresh, 10000) : undefined
    window.addEventListener('basket:returns', refresh)
    return () => {
      window.removeEventListener('basket:returns', refresh)
      active = false
      abort.abort()
      clearTimeout(retry)
      clearInterval(timer)
    }
  }, [enabled])
  return enabled ? { requests, error } : { requests: [], error: '' }
}
