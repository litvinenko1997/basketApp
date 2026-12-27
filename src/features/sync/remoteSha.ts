import { githubRequest } from '@/features/sync/githubRequest'
import type { Device } from '@/types/Device'
export async function remoteSha(device: Device, file: string) {
  const r = await githubRequest(
    device,
    '/contents/' + device.github.path + '/' + file + '?ref=' + encodeURIComponent(device.github.branch),
  )
  if (r.status === 404) return ''
  const result: unknown = await r.json()
  if (!result || typeof result !== 'object' || !('sha' in result) || typeof result.sha !== 'string')
    throw Error('Не удалось проверить версию файла')
  return result.sha
}
