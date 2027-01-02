import { db, actors } from '@/shared/db/db'
import { getDevice } from '@/shared/db/getDevice'
import { exportBackupJson } from '@/features/sync/exportBackupJson'
import { validateBackup } from '@/features/sync/validateBackup'
export async function recover(id: string) {
  await db.transaction('rw', db.tables, async (tx) => {
    actors.set(tx, 'Восстановление')
    const trash = await db.trash.get(id)
    if (!trash || Date.now() - trash.time >= 30 * 86400000) throw Error('Срок восстановления истёк')
    const current = await exportBackupJson()
    for (const r of trash.rows) {
      const row = current[r.table].find((x) => x.id === r.before.id)
      if (JSON.stringify(row) !== r.after)
        throw Error(
          'Связанные записи изменились. Восстановление остановлено, чтобы сохранить новые данные.',
        )
      const old = await db.table(r.table).get(r.before.id)
      const restored = { ...old, ...r.before }
      if (r.table === 'orders' && trash.change.kind === 'invoice') {
        delete restored.invoiceDeleted
        restored.invoiceRestored = true
      }
      await db.table(r.table).put(restored)
    }
    const device = await getDevice()
    if (device.pending)
      await db.settings.put({
        ...device,
        pending: device.pending.filter((x) => x.id !== trash.change.id || x.kind !== trash.change.kind),
      })
    validateBackup(await exportBackupJson())
    await db.trash.delete(id)
    await db.journal.add({
      id: crypto.randomUUID(),
      time: Date.now(),
      subject: trash.change.id,
      title: trash.title,
      description: 'Восстановлено из корзины',
    })
  })
}
