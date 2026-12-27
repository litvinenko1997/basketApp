import { isBlankRemote } from './isBlankRemote'
import { checkRepo } from '@/features/sync/checkRepo'
import { remoteSha } from '@/features/sync/remoteSha'
import { githubRequest } from '@/features/sync/githubRequest'
import { exportBackupJson } from '@/features/sync/exportBackupJson'
import { getDevice } from '@/shared/db/getDevice'
import { updateDevice } from '@/shared/db/updateDevice'
import { base64 } from '@/shared/lib/base64'
import { day } from '@/shared/lib/day'
import { logSync } from '@/features/sync/logSync'
import { validateBackup } from '@/features/sync/validateBackup'
export async function uploadBackup(automatic = false) {
  const action = automatic ? 'Автовыгрузка' : 'Выгрузка'
  try {
    const device = await getDevice()
    if (automatic && (!device.automatic || !device.token || device.lastDay === day())) return
    await checkRepo(device)
    const sha = await remoteSha(device, 'latest.json')
    if (sha && sha !== device.lastRemote && (device.lastRemote || !(await isBlankRemote(device)))) {
      if (
        automatic ||
        !confirm(
          'В репозитории есть другая версия. Для её просмотра нажмите «Отмена» и загрузите из репозитория. Перезаписать удалённую копию данными этого устройства?',
        )
      )
        throw Error('Выгрузка остановлена. Найдена другая версия.')
    }
    const data = validateBackup(await exportBackupJson(device.github.includePdf))
    const bytes = new TextEncoder().encode(JSON.stringify(data))
    if (bytes.length > 95000000)
      throw Error('Копия слишком большая. Отключите вложения PDF или сохраните файл локально.')
    const content = base64(bytes)
    const stamp = day()
    const dated = 'basket-backup-' + stamp + '.json'
    for (const file of [dated, 'latest.json']) {
      const old = file === 'latest.json' ? sha : await remoteSha(device, file)
      const res = await githubRequest(
        device,
        '/contents/' + device.github.path + '/' + file,
        'PUT',
        JSON.stringify({
          message: 'basket · ' + stamp + ' · ' + file,
          branch: device.github.branch,
          content,
          sha: old || undefined,
        }),
      )
      if (file === 'latest.json') {
        const result: { content: { sha: string } } = await res.json()
        await updateDevice({ lastDay: stamp, lastRemote: result.content.sha })
      }
    }
    await logSync(action, true, 'Отправлено заказов: ' + data.orders.length)
  } catch (e) {
    await logSync(action, false, e instanceof Error ? e.message : 'Ошибка сети')
    throw e
  }
}
