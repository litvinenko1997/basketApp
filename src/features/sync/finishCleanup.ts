import { db } from '@/shared/db/db'
import { getDevice } from '@/shared/db/getDevice'
import type { Device } from '@/types/Device'
export async function finishCleanup(device: Device) {
  await db.transaction('rw', db.settings, async () => {
    const latest = await getDevice()
    if (JSON.stringify(latest.github) !== JSON.stringify(device.github))
      throw Error('Изменились настройки GitHub')
    if (JSON.stringify(latest.pending) !== JSON.stringify(device.pending))
      throw Error('Появились новые удаления. Повторите выгрузку.')
    await db.settings.put({ ...latest, pending: [] })
  })
}
