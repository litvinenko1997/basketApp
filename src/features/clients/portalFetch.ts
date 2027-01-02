import { getDevice } from '@/shared/db/getDevice'
import { portalUrl } from './portalUrl'
export async function portalFetch(admin: boolean, path: string, init: RequestInit) {
  if (import.meta.env.DEV) return fetch(path, init)
  const url = portalUrl()

  if (!url || !/^https:\/\/[\w.-]+$/.test(url))
    throw Error('Администратор ещё не подключил сервис заявок к GitHub Pages')
  const headers = new Headers(init.headers)
  if (admin) {
    const device = await getDevice()
    const key = device.portalKey?.startsWith('adm_') ? device.adminSession : device.portalKey
    if (!key) throw Error('Проверьте токен приватной базы в профиле и дождитесь подключения заявок')
    headers.set('Authorization', 'Bearer ' + key)
  }
  return fetch(url + path, {
    ...init,
    headers,
    cache: 'no-store',
    redirect: 'error',
    signal: init.signal ?? AbortSignal.timeout(path === '/api/storage' ? 90000 : 45000),
  })
}
