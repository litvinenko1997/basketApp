import type { Device } from '@/types/Device'
import { gitCandidate } from '@/features/sync/gitCandidate'
import { checkRepo } from '@/features/sync/checkRepo'
import { githubRequest } from '@/features/sync/githubRequest'
export async function testConnection(form: HTMLFormElement, device: Device) {
  const candidate = gitCandidate(form, device)
  await checkRepo(candidate)
  const publicDevice: Device = {
    ...candidate,
    github: { ...candidate.github, repo: 'basketApp', path: 'public' },
  }
  await githubRequest(publicDevice, '/branches/' + encodeURIComponent(publicDevice.github.branch))
  await githubRequest(publicDevice, '/contents/public/client-accounts.json')
  const { owner, repo, branch } = candidate.github
  return (
    owner +
    '/' +
    repo +
    ' · ' +
    branch +
    '. Приватный репозиторий, ветка и публичный репозиторий basketApp доступны.'
  )
}
