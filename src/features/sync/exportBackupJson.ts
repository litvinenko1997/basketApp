import { db } from '@/shared/db/db'
import { readData } from '@/shared/db/readData'
import { getDevice } from '@/shared/db/getDevice'
import type { Backup } from '@/types/Backup'
export async function exportBackupJson(full = true): Promise<Backup> {
  return db.transaction('r', db.tables, async () => {
    const data = await readData()
    const { github } = await getDevice()
    const invoices = await db.invoices.toArray()
    if (!full) for (const d of invoices) delete d.pdf
    const cart = await db.settings.get('workspace')
    return {
      format: 'basket',
      version: 1,
      exportedAt: new Date().toISOString(),
      ...data,
      github,
      workspace: cart?.id === 'workspace' ? cart : undefined,
      invoices,
    }
  })
}
