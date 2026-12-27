import { checkRepo } from '@/features/sync/checkRepo'
import { remoteSha } from '@/features/sync/remoteSha'
import { githubRequest } from '@/features/sync/githubRequest'
import { getDevice } from '@/shared/db/getDevice'
import { validateBackup } from '@/features/sync/validateBackup'
import { logSync } from '@/features/sync/logSync'
export async function downloadBackup() {
  try {
    const device = await getDevice()
    await checkRepo(device)
    const sha = await remoteSha(device, 'latest.json')
    if (!sha) throw Error('Файл latest.json ещё не создан')
    const res = await githubRequest(
      device,
      '/contents/' + device.github.path + '/latest.json?ref=' + encodeURIComponent(device.github.branch),
      'GET',
      undefined,
      true,
    )
    return { snapshot: validateBackup(await res.json()), sha }
  } catch (e) {
    await logSync('Загрузка', false, e instanceof Error ? e.message : 'Ошибка сети')
    throw e
  }
}
