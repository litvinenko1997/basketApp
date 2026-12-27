import { db } from '@/shared/db/db'
import { defaultDevice } from '@/shared/db/defaultDevice'
export async function getDevice() {
  const value = await db.settings.get('device')
  return value?.id === 'device' ? value : defaultDevice
}
