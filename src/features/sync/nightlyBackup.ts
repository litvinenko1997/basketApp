import { getDevice } from '@/shared/db/getDevice'
import { day } from '@/shared/lib/day'
import { uploadBackup } from '@/features/sync/uploadBackup'
import { db } from '@/shared/db/db'
let retryAt = 0
export async function nightlyBackup() {
  if (!navigator.onLine || retryAt > Date.now()) return
  const device = await getDevice()
  if (
    !device.token ||
    (!device.pending?.length && (!device.automatic || !device.lastDay || device.lastDay >= day()))
  )
    return
  retryAt = Date.now() + 900000
  try {
    if (navigator.locks)
      await navigator.locks.request('basket-nightly', { ifAvailable: true }, async (lock) => {
        if (lock) await uploadBackup(true)
      })
    else await uploadBackup(true)
  } catch {
    const entry = await db.syncLogs.orderBy('time').last()
    if (entry?.message.includes('другая версия')) retryAt = Date.now() + 86400000
  }
}
