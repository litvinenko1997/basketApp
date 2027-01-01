import { portalEvents } from './portalEvents'
import { useEffect, useRef } from 'react'
import type { Data } from '@/types/Data'
import { pollClientOrderInbox } from './pollClientOrderInbox'

export function useClientOrderInbox(
  enabled: boolean,
  key: string | undefined,
  data: Pick<Data, 'clients' | 'products' | 'settings'> | null,
) {
  const running = useRef(false)
  const lastError = useRef('')
  const latest = useRef(data)
  latest.current = data
  const ready = !!data
  useEffect(() => {
    if (import.meta.env.DEV || !enabled || !key || !ready) return
    const stop = portalEvents({ key }, async () => {
      if (latest.current) return pollClientOrderInbox(latest.current, running, lastError)
    })
    let timer: ReturnType<typeof setTimeout>
    const daily = {
      schedule: () => {
        const now = new Date()
        const next = new Date(now.getTime() + 3 * 3600000)
        next.setUTCHours(24, 0, 2, 0)
        next.setTime(next.getTime() - 3 * 3600000)
        timer = setTimeout(() => {
          if (latest.current) void pollClientOrderInbox(latest.current, running, lastError)
          daily.schedule()
        }, next.getTime() - now.getTime())
      },
    }
    daily.schedule()
    return () => {
      clearTimeout(timer)
      stop()
    }
  }, [enabled, key, ready])
  useEffect(() => {
    if (!import.meta.env.DEV || !enabled || !data) return
    void pollClientOrderInbox(data, running, lastError)
    const timer = setInterval(() => void pollClientOrderInbox(data, running, lastError), 30000)
    return () => clearInterval(timer)
  }, [enabled, data])
}
