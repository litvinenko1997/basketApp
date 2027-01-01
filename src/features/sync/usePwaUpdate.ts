import { useEffect } from 'react'

export function usePwaUpdate(enabled: boolean) {
  useEffect(() => {
    if (!enabled || !('serviceWorker' in navigator)) return
    const abort = new AbortController()
    let controlled = !!navigator.serviceWorker.controller
    navigator.serviceWorker.addEventListener(
      'controllerchange',
      () => {
        if (controlled) window.location.reload()
        controlled = true
      },
      { signal: abort.signal },
    )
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
    window.addEventListener(
      'focus',
      () => {
        void navigator.serviceWorker
          .getRegistration()
          .then((registration) => registration?.update())
          .catch(() => undefined)
      },
      { signal: abort.signal },
    )
    return () => {
      abort.abort()
      clearInterval(timer)
    }
  }, [enabled])
}
