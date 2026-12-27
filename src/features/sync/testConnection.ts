import type { Device } from '@/types/Device'
import { gitCandidate } from '@/features/sync/gitCandidate'
import { checkRepo } from '@/features/sync/checkRepo'
export async function testConnection(form: HTMLFormElement, device: Device) {
  const candidate = gitCandidate(form, device)
  await checkRepo(candidate)
  const { owner, repo, branch } = candidate.github
  return (
    owner +
    '/' +
    repo +
    ' · ' +
    branch +
    '. Приватный репозиторий и ветка доступны. Запись проверяется при выгрузке.'
  )
}
