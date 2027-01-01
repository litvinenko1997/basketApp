import { publishClientData } from '@/features/clients/publishClientData'
import { pruneHistory } from './pruneHistory'
import { isBlankRemote } from './isBlankRemote'
import { checkRepo } from '@/features/sync/checkRepo'
import { remoteSha } from '@/features/sync/remoteSha'
import { githubRequest } from '@/features/sync/githubRequest'
import { fullBackup } from './fullBackup'
import { getDevice } from '@/shared/db/getDevice'
import { updateDevice } from '@/shared/db/updateDevice'
import { backupContent } from './backupContent'
import { day } from '@/shared/lib/day'
import { logSync } from '@/features/sync/logSync'
import { finishCleanup } from './finishCleanup'

export async function writeBackup(automatic = false) {
  const action = automatic ? 'Автовыгрузка' : 'Выгрузка'
  try {
    const device = await getDevice()
    if (
      automatic &&
      !device.pending?.length &&
      (!device.automatic || !device.token || device.lastDay === day())
    )
      return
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
    const data = await fullBackup()
    const content = await backupContent(device, new TextEncoder().encode(JSON.stringify(data)))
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
    if (device.pending?.length) {
      await pruneHistory(device)
      await finishCleanup(device)
    }
    if (!automatic && !import.meta.env.DEV && device.github.repo === 'basketBaza') {
      try {
        await publishClientData(data, true)
      } catch (error) {
        throw Error(
          'Копия сохранена в GitHub. Не все статусы опубликованы. Повторите выгрузку. ' +
            (error instanceof Error ? error.message : ''),
        )
      }
    }
    await logSync(
      action,
      true,
      'Заказы · ' +
        data.orders.length +
        ' / PDF · ' +
        data.invoices.length +
        ' / Фото · ' +
        [...data.products, ...data.clients, ...data.returns].filter((o) => o.photo).length,
    )
  } catch (e) {
    await logSync(action, false, e instanceof Error ? e.message : 'Ошибка сети')
    throw e
  }
}
