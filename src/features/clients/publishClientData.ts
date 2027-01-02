import { balance } from '@/entities/orders/balance'
import { shipmentDay } from '@/entities/orders/shipmentDay'
import { round } from '@/shared/lib/round'
import { ClientDatabase } from '@/types/ClientDatabase'
import type { Data } from '@/types/Data'
import { minimumFor } from '@/entities/orders/minimumFor'
import { getUserAccounts } from './getUserAccounts'
import { saveClientDatabase } from './saveClientDatabase'
import { DEFAULT_DELIVERY_DAYS } from '@/shared/lib/deliverySchedule'

export async function publishClientData(
  data: Pick<Data, 'clients' | 'products' | 'orders' | 'returns' | 'settings'>,
  accounts: Awaited<ReturnType<typeof getUserAccounts>>,
  saved?: Map<string, string>,
) {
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
  const catalog = data.products.filter((product) => product.active)
  const failed: string[] = []
  const conflicts: string[] = []
  for (const account of accounts)
    if (account.role === 'user') {
      const client = clients.get(account.clientId)
      if (!client) continue
      try {
        const clientOrders = (orders.get(account.clientId) ?? []).map((order) => {
          const publishedOrder = { ...order }
          delete publishedOrder.courier
          delete publishedOrder.proof
          return publishedOrder
        })
        const database = ClientDatabase.parse({
          clientId: account.clientId,
          account,
          client,
          adminPhone: data.settings.phone ?? '',
          minimumOrder: minimumFor(data.settings, client),
          deliveryDays: data.settings.deliveryDays ?? DEFAULT_DELIVERY_DAYS,
          creditBlocked:
            client.blockCredit && client.creditLimit !== undefined
              ? clientOrders.filter(shipmentDay).reduce((s, o) => s + Math.max(0, balance(o)), 0) >=
                client.creditLimit
              : undefined,
          products: client.personalDiscount
            ? catalog.map((p) => ({
                ...p,
                price: round((p.price * (100 - client.personalDiscount!)) / 100),
              }))
            : catalog,
          orders: clientOrders,
          returns: (returns.get(account.clientId) ?? []).map((r) => ({
            ...r,
            seller: { ...r.seller, trips: undefined },
          })),
        })
        const signature = Array.from(
          new Uint8Array(
            await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(database))),
          ),
        ).join('.')

        if (saved?.get(account.clientId) === signature) continue
        if (!import.meta.env.DEV) database.publication = signature
        await saveClientDatabase(database, !import.meta.env.DEV)
        if (typeof localStorage !== 'undefined')
          localStorage.removeItem('basket.pending.' + account.clientId)
        saved?.set(account.clientId, signature)
      } catch (error) {
        if (typeof localStorage !== 'undefined')
          localStorage.setItem('basket.pending.' + account.clientId, '1')
        if (
          typeof localStorage !== 'undefined' &&
          localStorage.getItem('conflict.basket.publication.' + account.clientId)
        )
          conflicts.push(client.name)
        else
          failed.push(client.name + ' — ' + (error instanceof Error ? error.message : 'ошибка записи'))
      }
    }
  if (conflicts.length) {
    const message =
      'Сверьте кабинеты в разделе «Профиль → Копии → Диагностика». ' +
      conflicts.slice(0, 3).join(', ') +
      (conflicts.length > 3 ? ' и ещё ' + (conflicts.length - 3) : '')
    if (!failed.length) throw new PublicationConflict(message)
    failed.unshift(message)
  }
  if (failed.length) throw Error(failed.slice(0, 3).join('. '))
}
export class PublicationConflict extends Error {}
