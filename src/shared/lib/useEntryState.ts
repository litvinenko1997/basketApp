import { useState, useLayoutEffect } from 'react'
// Store only list controls in the current history entry. Opening a new section starts fresh.
export function useEntryState<T>(key: string, initial: T) {
  const hash = location.hash
  const [value, setValue] = useState<T>(() => history.state?.list?.[key] ?? initial)
  useLayoutEffect(() => {
    if (
      location.hash !== hash ||
      history.state?.list?.[key] === value ||
      (value === initial && !(key in (history.state?.list ?? {})))
    )
      return
    try {
      history.replaceState({ ...history.state, list: { ...history.state?.list, [key]: value } }, '')
    } catch {
      // A browser may throttle history writes while typing. The visible filter still works.
    }
  }, [value, key, hash])
  return [value, setValue] as const
}
