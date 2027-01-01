import { getDevice } from '@/shared/db/getDevice'
export async function portalFetch(admin: boolean, path: string, init: RequestInit) {
  if (import.meta.env.DEV) return fetch(path, init)
  const url = (
    import.meta.env.VITE_PORTAL_URL || 'https://basket-orders.colalitvinenko1.workers.dev'
  ).replace(/\/$/, '')
  if (!url || !/^https:\/\/[\w.-]+$/.test(url))
    throw Error('Администратор ещё не подключил сервис заявок к GitHub Pages')
  const headers = new Headers(init.headers)
  if (admin) {
    const key = (await getDevice()).portalKey
    if (!key) throw Error('Проверьте токен приватной базы в профиле и дождитесь подключения заявок')
    headers.set('Authorization', 'Bearer ' + key)
  }
  return fetch(url + path, {
    ...init,
    headers,
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(30000),
  })
}
