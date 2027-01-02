import { backToSource } from '@/shared/lib/backToSource'
import type { Removal } from '@/types/Removal'
import { db } from '@/shared/db/db'
import { exportBackupJson } from '@/features/sync/exportBackupJson'
import { pruneBackup } from './pruneBackup'
import { getDevice } from '@/shared/db/getDevice'
import { checkReservedProduct } from '@/features/catalog/checkReservedProduct'
import { uploadBackup } from '@/features/sync/uploadBackup'
import { notify } from '@/shared/lib/notify'
import { navigate } from '@/shared/lib/navigate'
import { getUserAccounts } from '@/features/clients/getUserAccounts'
import { deleteClientAccount } from '@/features/clients/deleteClientAccount'
import { saveClientAccount } from '@/features/clients/saveClientAccount'
import { saveClientDatabase } from '@/features/clients/saveClientDatabase'
import type { Device } from '@/types/Device'
import { keepDeleted } from './keepDeleted'
export async function removeRecord(change: Removal) {
  const { kind, id } = change
  const accounts =
    kind === 'client' && (import.meta.env.DEV || (await getDevice()).portalKey)
      ? await getUserAccounts()
      : []
  const removedAccount = accounts.find((user) => user.role === 'user' && user.clientId === id)
  const removedDatabase =
    kind === 'client' && (import.meta.env.DEV || (await getDevice()).portalKey)
      ? await deleteClientAccount(id)
      : undefined
  let device: Device
  try {
    device = await db.transaction('rw', db.tables, async () => {
      if (kind === 'product') {
        const p = await db.products.get(id)
        if (p) await checkReservedProduct(p)
      }
      const original = await exportBackupJson()
      const data = pruneBackup(original, [change])
      for (const name of ['orders', 'returns', 'clients', 'invoices', 'products'] as const) {
        const keep = new Set(data[name].map((item) => item.id))
        await db[name].bulkDelete(
          original[name].filter((item) => !keep.has(item.id)).map((item) => item.id),
        )
      }
      const prices = new Map(original.products.map((p) => [p.id, p.stock])),
        old = new Map(original.orders.map((o) => [o.id, o]))
      await db.orders.bulkPut(
        data.orders.filter((o) => JSON.stringify(o) !== JSON.stringify(old.get(o.id))),
      )
      const oldReturns = new Map(original.returns.map((r) => [r.id, r]))
      await db.returns.bulkPut(
        data.returns.filter((r) => JSON.stringify(r) !== JSON.stringify(oldReturns.get(r.id))),
      )
      await db.products.bulkPut(data.products.filter((p) => p.stock !== prices.get(p.id)))
      await db.invoices.bulkPut(data.invoices.filter((d) => !d.pdf))
      const counts = new Map(original.clients.map((c) => [c.id, c.activities?.length ?? 0]))
      for (const c of data.clients)
        if (c.activities.length !== counts.get(c.id))
          await db.clients.update(c.id, { activities: c.activities })
      if (data.workspace) await db.settings.put(data.workspace)
      else await db.settings.delete('workspace')
      await db.settings.delete('restore-point')
      await keepDeleted(original, await exportBackupJson(), change)
      const d = await getDevice()
      await db.settings.put({ ...d, pending: [...(d.pending ?? []), change] })
      return d
    })
  } catch (error) {
    if (removedAccount?.role === 'user') await saveClientAccount(removedAccount)
    if (removedDatabase) await saveClientDatabase(removedDatabase)
    throw error
  }
  if (kind === 'order' && location.hash === '#/orders/' + id) backToSource('#/orders')
  else if (kind !== 'summary' && kind !== 'statement')
    navigate({ product: 'catalog', order: 'orders', return: 'returns', client: 'clients' }[kind])
  if (!device.token || !navigator.onLine) {
    notify('Удалено на устройстве. GitHub ожидает подключения.')
    return
  }
  try {
    await uploadBackup(true)
    notify('Удалено на устройстве и в копиях GitHub')
  } catch (e) {
    notify(
      'На устройстве удалено. GitHub ожидает синхронизации. ' + (e instanceof Error ? e.message : ''),
      true,
    )
  }
}
