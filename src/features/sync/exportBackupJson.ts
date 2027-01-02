import { db } from '@/shared/db/db'
import { readData } from '@/shared/db/readData'
import { getDevice } from '@/shared/db/getDevice'
import type { Backup } from '@/types/Backup'
import { Settings } from '@/types/Settings'
export async function exportBackupJson(includeClientCredentials = false): Promise<Backup> {
  return db.transaction('r', db.tables, async () => {
    const data = await readData(true)
    const { github } = await getDevice()
    const invoices = await db.invoices.toArray()
    const clients = includeClientCredentials
      ? data.clients
      : data.clients.map((client) => {
          const copy = { ...client }
          delete copy.portalLogin
          delete copy.portalPassword
          delete copy.portalCreatedAt
          return copy
        })

    const cart = await db.settings.get('workspace')
    return {
      format: 'basket',
      version: 1,
      exportedAt: new Date().toISOString(),
      ...data,
      settings: Settings.parse(data.settings),
      clients,
      github: { ...github, includePdf: true },
      workspace: cart?.id === 'workspace' ? cart : undefined,
      invoices,
    }
  })
}
