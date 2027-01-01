import { useEffect, useRef, useState } from 'react'
import { ClientDatabase } from '@/types/ClientDatabase'
import type { Data } from '@/types/Data'
import { notify } from '@/shared/lib/notify'
import { minimumFor } from '@/entities/orders/minimumFor'
import { getUserAccounts } from './getUserAccounts'
import { saveClientDatabase } from './saveClientDatabase'

export function useClientDatabaseSync(
  enabled: boolean,
  data: Pick<Data, 'clients' | 'products' | 'orders' | 'returns' | 'settings'> | null,
) {
  const [revision, refresh] = useState(0)
  useEffect(() => {
    if (!enabled || import.meta.env.DEV) return
    const timer = setInterval(() => refresh((value) => value + 1), 60000)
    const abort = new AbortController()
    window.addEventListener('basket:accounts', () => refresh((value) => value + 1), {
      signal: abort.signal,
    })
    return () => {
      clearInterval(timer)
      abort.abort()
    }
  }, [enabled])
  const saved = useRef(new Map<string, string>())
  useEffect(() => {
    if (!enabled || !data) return
    let active = true
    void (async () => {
      const accounts = await getUserAccounts()
      if (!active) return
      const clients = new Map(data.clients.map((client) => [client.id, client]))
      const orders = new Map<string, typeof data.orders>()
      const returns = new Map<string, typeof data.returns>()
      for (const order of data.orders) {
        const rows = orders.get(order.clientId) ?? []
        rows.push(order)
        orders.set(order.clientId, rows)
      }
      for (const record of data.returns) {
        const rows = returns.get(record.clientId) ?? []
        rows.push(record)
        returns.set(record.clientId, rows)
      }
      for (const account of accounts)
        if (account.role === 'user') {
          const client = clients.get(account.clientId)
          if (!client) continue
          const database = ClientDatabase.parse({
            clientId: account.clientId,
            account,
            client,
            adminPhone: data.settings.phone ?? '',
            minimumOrder: minimumFor(data.settings, client),
            products: data.products.filter((product) => product.active),
            orders: orders.get(account.clientId) ?? [],
            returns: returns.get(account.clientId) ?? [],
          })
          const signature = JSON.stringify(database)
          if (!active) return
          if (saved.current.get(account.clientId) === signature) continue
          await saveClientDatabase(database)
          if (active) saved.current.set(account.clientId, signature)
        }
    })().catch((error: unknown) => {
      notify(
        'Не удалось обновить JSON-базу клиента. ' +
          (error instanceof Error ? error.message : 'Ошибка локальной базы'),
        true,
      )
    })
    return () => {
      active = false
    }
  }, [enabled, data, revision])
}
