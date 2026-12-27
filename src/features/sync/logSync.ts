import { db } from '@/shared/db/db'
export async function logSync(action: string, ok: boolean, message: string) {
  await db.syncLogs.add({ id: crypto.randomUUID(), time: new Date().toISOString(), action, ok, message })
}
