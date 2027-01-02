import { remoteSha as currentSha } from './remoteSha'
import { pruneBackup } from '@/features/removal/pruneBackup'
import type { Backup } from '@/types/Backup'
import { validateBackup } from '@/features/sync/validateBackup'
import { exportBackupJson } from '@/features/sync/exportBackupJson'
import { db, actors } from '@/shared/db/db'
import { getDevice } from '@/shared/db/getDevice'
import { reconcileStages } from '@/entities/clients/reconcileStages'
import { getUserAccounts } from '@/features/clients/getUserAccounts'
export async function restoreBackup(input: Backup, remoteSha = '', emptyOnly = false) {
  const validated = validateBackup(input)
  const githubAccounts =
    import.meta.env.DEV || !(await getDevice()).portalKey ? undefined : await getUserAccounts()
  if (remoteSha && (await currentSha(await getDevice(), 'latest.json')) !== remoteSha)
    throw Error('Копия изменилась. Загрузите её заново и проверьте данные.')
  await db.transaction('rw', db.tables, async (tx) => {
    actors.set(tx, 'Восстановление')
    const previous = await exportBackupJson(true)
    if (
      emptyOnly &&
      (previous.clients.length ||
        previous.orders.length ||
        previous.products.length ||
        previous.returns.length ||
        previous.workspace ||
        (await db.settings.get('profile')) ||
        (await db.trash.count()))
    )
      throw Error('На устройстве появились данные. Автозагрузка остановлена.')
    const device = await getDevice()
    const data = device.pending?.length ? pruneBackup(validated, device.pending) : validated
    for (const table of db.tables) if (!['journal', 'trash'].includes(table.name)) await table.clear()
    await db.settings.put({ id: 'restore-point', snapshot: previous })
    await db.settings.put(data.settings)
    if (data.workspace) await db.settings.put(data.workspace)
    await db.settings.put({
      ...device,
      initialized: true,
      lastRemote: remoteSha,
      automatic: remoteSha ? device.automatic : false,
    })
    const accounts = githubAccounts ?? []
    const restoredClients = reconcileStages(data.clients, data.orders).map((client) => {
      const account = accounts.find((item) => item.role === 'user' && item.clientId === client.id)
      return account?.role === 'user'
        ? {
            ...client,
            portalLogin: account.login,
            portalPassword: account.password,
            portalCreatedAt: account.createdAt,
          }
        : {
            ...client,
            portalLogin: client.portalLogin,
            portalPassword: client.portalPassword,
            portalCreatedAt: client.portalCreatedAt,
          }
    })
    await db.clients.bulkAdd(restoredClients)
    await db.products.bulkAdd(data.products)
    await db.orders.bulkAdd(data.orders)
    await db.returns.bulkAdd(data.returns)
    await db.invoices.bulkAdd(data.invoices)
    await db.syncLogs.bulkAdd(data.syncLogs)
  })
}
