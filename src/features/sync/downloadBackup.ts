import { checkRepo } from '@/features/sync/checkRepo'
import { remoteSha } from '@/features/sync/remoteSha'
import { readSnapshot } from './readSnapshot'
import { getDevice } from '@/shared/db/getDevice'

import { logSync } from '@/features/sync/logSync'
export async function downloadBackup() {
  try {
    const device = await getDevice()
    await checkRepo(device)
    const sha = await remoteSha(device, 'latest.json')
    if (!sha) throw Error('Файл latest.json ещё не создан')
    const snapshot = await readSnapshot(device)
    if (sha !== (await remoteSha(device, 'latest.json')))
      throw Error('Копия изменилась во время загрузки. Повторите проверку.')
    return { snapshot, sha }
  } catch (e) {
    await logSync('Загрузка', false, e instanceof Error ? e.message : 'Ошибка сети')
    throw e
  }
}
