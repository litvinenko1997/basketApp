import { readSnapshot } from './readSnapshot'
import type { Device } from '@/types/Device'
export async function isBlankRemote(device: Device) {
  const data = await readSnapshot(device)
  return (
    !data.clients.length &&
    !data.products.length &&
    !data.returns.length &&
    !data.invoices.length &&
    !data.orders.length &&
    !data.workspace &&
    !data.syncLogs.length &&
    Object.entries(data.settings).every(([k, v]) => k === 'id' || !v)
  )
}
