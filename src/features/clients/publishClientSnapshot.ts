import type { Backup } from '@/types/Backup'
import type { Order } from '@/types/Order'
import type { ReturnRecord } from '@/types/ReturnRecord'
import { getDevice } from '@/shared/db/getDevice'
import { githubRequest } from '@/features/sync/githubRequest'
import { remoteSha } from '@/features/sync/remoteSha'
import { base64 } from '@/shared/lib/base64'
import { DeliveryAddress } from '@/types/DeliveryAddress'

/**
 * Публикует client-snapshot.json в публичный репо basketApp/public.
 * Содержит только: каталог (products), настройки (phone, minimumOrder),
 * заказы клиентов (без конфиденциальных данных других клиентов не нужных пользователям).
 * Вызывается после каждого бэкапа с устройства админа.
 */
export async function publishClientSnapshot(backup: Backup): Promise<void> {
  const device = await getDevice()
  // Публикуем только если задан publicToken — он нужен для записи в публичный репо
  if (!device.publicToken) return

  const snapshot = {
    exportedAt: backup.exportedAt,
    adminPhone: backup.settings.phone ?? '',
    minimumOrder: backup.settings.minimumOrder ?? 0,
    products: backup.products,
    orders: backup.orders as Order[],
    returns: backup.returns as ReturnRecord[],
    clients: backup.clients.map((client) => ({
      id: client.id,
      name: client.name,
      outlet: client.outlet,
      address: client.address,
      addresses: (client.addresses ?? []) as DeliveryAddress[],
      contact: client.contact,
      phone: client.phone,
      kind: client.kind,
      exchange: typeof client.exchange === 'boolean' ? client.exchange : undefined,
    })),
  }

  const publicDevice = {
    ...device,
    token: device.publicToken, // используем publicToken для записи в публичный репо
    github: {
      ...device.github,
      repo: 'basketApp',
      path: 'public',
    },
  }

  const sha = await remoteSha(publicDevice, 'client-snapshot.json')
  const content = base64(
    new TextEncoder().encode(JSON.stringify(snapshot, null, 2) + '\n'),
  )
  await githubRequest(
    publicDevice,
    '/contents/public/client-snapshot.json',
    'PUT',
    JSON.stringify({
      message: 'basket · снапшот для клиентского кабинета',
      branch: publicDevice.github.branch,
      content,
      sha: sha || undefined,
    }),
  )
}
