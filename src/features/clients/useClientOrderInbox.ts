import { useEffect, useRef } from 'react'
import type { Data } from '@/types/Data'
import { pollClientOrderInbox } from './pollClientOrderInbox'

export function useClientOrderInbox(
  enabled: boolean,
  data: Pick<Data, 'clients' | 'products' | 'settings'> | null,
) {
  const running = useRef(false)
  const lastError = useRef('')
  useEffect(() => {
    if (!enabled || !data || !import.meta.env.DEV) return
    void pollClientOrderInbox(data, running, lastError)
    const timer = setInterval(() => void pollClientOrderInbox(data, running, lastError), 2000)
    return () => clearInterval(timer)
  }, [enabled, data])
}
