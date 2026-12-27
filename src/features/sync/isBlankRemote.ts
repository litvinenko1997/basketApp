import { githubRequest } from '@/features/sync/githubRequest'
import { validateBackup } from '@/features/sync/validateBackup'
import type { Device } from '@/types/Device'
export async function isBlankRemote(device: Device) {
  const res = await githubRequest(
    device,
    '/contents/' + device.github.path + '/latest.json?ref=' + encodeURIComponent(device.github.branch),
    'GET',
    undefined,
    true,
  )
  const data = validateBackup(await res.json())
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
