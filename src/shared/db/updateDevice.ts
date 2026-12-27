import type { Device } from '@/types/Device'
import { db } from '@/shared/db/db'
import { getDevice } from '@/shared/db/getDevice'
export async function updateDevice(patch: Partial<Omit<Device, 'id'>>) {
  await db.transaction('rw', db.settings, async () => {
    await db.settings.put({ ...(await getDevice()), ...patch })
  })
}
