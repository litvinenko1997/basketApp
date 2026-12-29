import { db } from '@/shared/db/db'
import type { Client } from '@/types/Client'
import { clientKeys } from '@/entities/clients/clientKeys'
export async function insertClients(clients: Client[]) {
  if (!clients.length) throw Error('Нет новых клиентов')
  await db.transaction('rw', db.clients, async () => {
    const keys = new Set((await db.clients.toArray()).flatMap(clientKeys))
    for (const client of clients) {
      const ids = clientKeys(client)
      if (ids.some((id) => keys.has(id)))
        throw Error('Список клиентов изменился. Проверьте предпросмотр.')
      ids.forEach((id) => keys.add(id))
    }
    await db.clients.bulkAdd(clients)
  })
}
