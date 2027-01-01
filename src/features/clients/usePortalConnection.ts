import { useEffect } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { githubRequest } from '@/features/sync/githubRequest'
import { getDevice } from '@/shared/db/getDevice'
import { updateDevice } from '@/shared/db/updateDevice'
import { notify } from '@/shared/lib/notify'

export function usePortalConnection(enabled: boolean) {
  const device = useLiveQuery(getDevice, [])
  useEffect(() => {
    if (import.meta.env.DEV || !enabled || !device?.token || device.portalKey) return
    if (device.github.owner !== 'litvinenko1997' || device.github.repo !== 'basketBaza') return
    let active = true
    let timer: ReturnType<typeof setTimeout>
    void (async function connect() {
      try {
        const response = await githubRequest(
          device,
          '/contents/portal-key.json?ref=main',
          'GET',
          undefined,
          true,
        )
        const { key } = await response.json()
        if (!response.ok || typeof key !== 'string' || !/^[a-f0-9]{64}$/.test(key))
          throw Error('Нет ключа кабинета в приватной базе')
        if (active && (await getDevice()).token === device.token) await updateDevice({ portalKey: key })
      } catch (error) {
        if (!active) return
        notify(
          'Не удалось подключить заявки. ' +
            (error instanceof Error ? error.message : 'Проверьте PAT в профиле'),
          true,
        )
        timer = setTimeout(connect, 60000)
      }
    })()
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [enabled, device?.token, device?.portalKey, device?.github.owner, device?.github.repo])
  return device?.portalKey
}
