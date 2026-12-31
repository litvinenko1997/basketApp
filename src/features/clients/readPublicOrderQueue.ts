import { ClientOrderRequestDatabase } from '@/types/ClientOrderRequest'
import { readPublicFile } from './readPublicFile'

/**
 * Читает очередь заявок клиентов из публичного репо без токена.
 */
export async function readPublicOrderQueue() {
  const value = await readPublicFile('client-order-requests.json')
  if (!value) return { requests: [], deletedIds: [] as string[] }
  const parsed = ClientOrderRequestDatabase.safeParse(value)
  if (!parsed.success) throw Error('JSON-очередь заявок повреждена или имеет неверный формат')
  return parsed.data
}
