import { useEffect, useState } from 'react'
import type { ClientReturnRequest } from '@/types/ClientReturnRequest'
import { requestClientReturnInbox } from './requestClientReturnInbox'

export function useClientReturnRequests() {
  const [requests, setRequests] = useState<ClientReturnRequest[]>([])
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    const timer = window.setInterval(
      () =>
        void requestClientReturnInbox()
          .then((next) => {
            if (active) {
              setRequests(next)
              setError('')
            }
          })
          .catch((cause: unknown) => {
            if (active)
              setError(
                cause instanceof Error ? cause.message : 'Не удалось получить заявки на возврат',
              )
          }),
      10000,
    )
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
    return () => {
      active = false
      clearInterval(timer)
    }
  }, [])
  return { requests, error }
}
