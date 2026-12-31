import { useEffect } from 'react'

export function usePwaUpdate(enabled: boolean) {
  useEffect(() => {
    if (!enabled || !('serviceWorker' in navigator)) return
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      window.location.reload()
    })
    void navigator.serviceWorker
      .getRegistration()
      .then((registration) => registration?.update())
      .catch(() => undefined)
    const timer = window.setInterval(() => {
      void navigator.serviceWorker
        .getRegistration()
        .then((registration) => registration?.update())
        .catch(() => undefined)
    }, 60_000)
    window.addEventListener('focus', () => {
      void navigator.serviceWorker
        .getRegistration()
        .then((registration) => registration?.update())
        .catch(() => undefined)
    })
    return () => {
      clearInterval(timer)
    }
  }, [enabled])
}
