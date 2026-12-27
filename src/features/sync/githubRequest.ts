import type { Device } from '@/types/Device'
export async function githubRequest(
  device: Device,
  resource = '',
  method: 'GET' | 'PUT' = 'GET',
  body?: string,
  raw = false,
) {
  const { owner, repo } = device.github
  if (!device.token) throw Error('Сохраните токен в профиле')
  if (!navigator.onLine) throw Error('Нет соединения с интернетом')
  const res = await fetch(
    'https://api.github.com/repos/' +
      encodeURIComponent(owner) +
      '/' +
      encodeURIComponent(repo) +
      resource,
    {
      method,
      body,
      redirect: 'error',
      cache: 'no-store',
      credentials: 'omit',
      signal: AbortSignal.timeout(90000),
      headers: {
        Accept: raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json',
        Authorization: 'Bearer ' + device.token,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
    },
  )
  if (!res.ok && !(res.status === 404 && method === 'GET' && resource.startsWith('/contents/') && !raw))
    throw Error(
      (
        {
          401: 'Проверьте срок действия токена',
          403: 'Проверьте права Contents и лимит GitHub',
          404: 'Репозиторий, ветка или файл не найдены',
          409: 'Копия уже изменена. Сначала загрузите её.',
          422: 'Проверьте ветку, размер и версию файла',
        } as Record<number, string>
      )[res.status] ?? 'Ошибка GitHub ' + res.status,
    )
  return res
}
