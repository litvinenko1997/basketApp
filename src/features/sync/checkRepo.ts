import { githubRequest } from '@/features/sync/githubRequest'
import type { Device } from '@/types/Device'
import { GitSettings } from '@/types/GitSettings'
export async function checkRepo(device: Device) {
  const g = GitSettings.parse(device.github)
  const repo: unknown = await (await githubRequest(device)).json()
  if (!repo || typeof repo !== 'object' || !('private' in repo) || repo.private !== true)
    throw Error('Для бэкапа нужен приватный репозиторий')
  await githubRequest(device, '/branches/' + encodeURIComponent(g.branch))
}
