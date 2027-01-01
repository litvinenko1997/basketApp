import { useEffect, useState } from 'react'
import type { ClientReturnRequest } from '@/types/ClientReturnRequest'
import { requestClientReturnInbox } from './requestClientReturnInbox'

export function useClientReturnRequests() {
  const [requests, setRequests] = useState<ClientReturnRequest[]>([])
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    const { refresh } = {
      refresh: () => {
        void requestClientReturnInbox()
          .then((next) => {
            if (active) {
              setRequests(next)
              setError('')
            }
          })
          .catch((cause: unknown) => {
            if (active)
              setError(cause instanceof Error ? cause.message : 'Не удалось получить заявки на возврат')
          })
      },
    }
    refresh()
    const timer = import.meta.env.DEV ? window.setInterval(refresh, 10000) : undefined
    window.addEventListener('basket:returns', refresh)
    return () => {
      window.removeEventListener('basket:returns', refresh)
      active = false
      clearInterval(timer)
    }
  }, [])
  return { requests, error }
}
