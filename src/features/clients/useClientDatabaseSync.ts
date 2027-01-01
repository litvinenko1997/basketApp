import { useEffect, useRef } from 'react'
import { notify } from '@/shared/lib/notify'
import { readData } from '@/shared/db/readData'
import type { Data } from '@/types/Data'
import { publishClientData } from './publishClientData'
export function useClientDatabaseSync(
  enabled: boolean,
  data: Pick<Data, 'clients' | 'products' | 'orders' | 'returns' | 'settings'> | null,
) {
  const saved = useRef(new Map<string, string>())
  const local = import.meta.env.DEV ? data : null
  useEffect(() => {
    if (!enabled) return
    const abort = new AbortController()
    if (local)
      void publishClientData(local, false, saved.current).catch((error) => notify(error.message, true))
    else if (!import.meta.env.DEV)
      window.addEventListener(
        'basket:accounts',
        () => {
          void readData()
            .then((current) => publishClientData(current, false))
            .catch((error) => notify(error.message, true))
        },
        { signal: abort.signal },
      )
    return () => abort.abort()
  }, [enabled, local])
}
