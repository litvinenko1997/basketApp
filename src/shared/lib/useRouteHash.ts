import { useEffect, useState } from 'react'
export function useRouteHash(home: string) {
  const [hash, setHash] = useState(location.hash)
  useEffect(() => {
    const abort = new AbortController()
    history.replaceState({ ...history.state, basketEntry: true }, '')
    window.addEventListener(
      'hashchange',
      (event) => {
        const from = new URL(event.oldURL || location.href).hash || home
        if (!history.state?.basketEntry) {
          history.replaceState({ ...history.state, basketEntry: true, basketFrom: from }, '')
          window.scrollTo(0, 0)
        }
        setHash(location.hash)
      },
      { signal: abort.signal },
    )
    return () => abort.abort()
  }, [home])
  return hash
}
