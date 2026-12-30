import { useEffect } from 'react'
import { nightlyBackup } from '@/features/sync/nightlyBackup'
export function useNightlyBackup(enabled = true) {
  useEffect(() => {
    if (!enabled) return
    const now = new Date()
    const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
    const midnight = setTimeout(nightlyBackup, next.getTime() - now.getTime() + 100)
    const timer = setInterval(nightlyBackup, 30000)
    window.addEventListener('online', nightlyBackup)
    document.addEventListener('visibilitychange', nightlyBackup)
    void nightlyBackup()
    return () => {
      clearInterval(timer)
      clearTimeout(midnight)
      window.removeEventListener('online', nightlyBackup)
      document.removeEventListener('visibilitychange', nightlyBackup)
    }
  }, [enabled])
}
