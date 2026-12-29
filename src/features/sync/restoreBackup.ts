import { pruneBackup } from '@/features/removal/pruneBackup'
import type { Backup } from '@/types/Backup'
import { validateBackup } from '@/features/sync/validateBackup'
import { exportBackupJson } from '@/features/sync/exportBackupJson'
import { db } from '@/shared/db/db'
import { getDevice } from '@/shared/db/getDevice'
import { reconcileStages } from '@/entities/clients/reconcileStages'
export async function restoreBackup(input: Backup, remoteSha = '') {
  const validated = validateBackup(input)
  await db.transaction('rw', db.tables, async () => {
    const previous = await exportBackupJson(true)
    const device = await getDevice()
    const data = device.pending?.length ? pruneBackup(validated, device.pending) : validated
    for (const table of db.tables) await table.clear()
    await db.settings.put({ id: 'restore-point', snapshot: previous })
    await db.settings.put(data.settings)
    if (data.workspace) await db.settings.put(data.workspace)
    await db.settings.put({
      ...device,
      initialized: true,
      lastRemote: remoteSha,
      automatic: remoteSha ? device.automatic : false,
    })
    await db.clients.bulkAdd(reconcileStages(data.clients, data.orders))
    await db.products.bulkAdd(data.products)
    await db.orders.bulkAdd(data.orders)
    await db.returns.bulkAdd(data.returns)
    await db.invoices.bulkAdd(data.invoices)
    await db.syncLogs.bulkAdd(data.syncLogs)
  })
}
