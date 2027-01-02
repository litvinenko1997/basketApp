import { portalFetch } from '@/features/clients/portalFetch'
import type { Device } from '@/types/Device'
import { githubError } from '@/features/sync/githubError'
export async function githubRequest(
  device: Device,
  resource = '',
  method: 'GET' | 'PUT' | 'DELETE' = 'GET',
  body?: string,
  raw = false,
) {
  const { owner, repo } = device.github
  if (
    !device.token &&
    device.adminSession &&
    method === 'GET' &&
    resource.startsWith('/contents/backups/')
  ) {
    const response = await portalFetch(false, '/api/admin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'backup',
        path: resource,
        raw: raw ? 'yes' : 'no',
        token: device.adminSession,
      }),
    })
    if (!response.ok && response.status !== 404)
      throw Error('Не удалось получить резервную копию. Проверьте подключение и повторите вход.')
    return response
  }
  if (!device.token) throw Error('Вставьте Fine-grained PAT в профиле')
  if (!navigator.onLine) throw Error('Нет соединения с интернетом')
  const controller = new AbortController()
  const timeout = setTimeout(
    () => controller.abort(),
    method === 'PUT' || resource.startsWith('/contents/') ? 90000 : 20000,
  )
  let res: Response
  try {
    res = await fetch(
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
        signal: controller.signal,
        headers: {
          Accept: raw
            ? 'application/vnd.github.raw+json'
            : resource.startsWith('/contents/') && method === 'GET'
              ? 'application/vnd.github.object+json'
              : 'application/vnd.github+json',
          Authorization: 'Bearer ' + device.token,
          ...(body ? { 'Content-Type': 'application/json' } : {}),
        },
      },
    )
  } catch {
    throw Error(
      controller.signal.aborted
        ? 'GitHub не ответил вовремя. Повторите проверку.'
        : 'Браузер не смог связаться с api.github.com. Проверьте сеть и доступ к GitHub.',
    )
  } finally {
    clearTimeout(timeout)
  }
  if (!res.ok && !(res.status === 404 && method === 'GET' && resource.startsWith('/contents/')))
    throw Error(githubError(res, device, resource, method))
  return res
}
