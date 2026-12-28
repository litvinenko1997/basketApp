import type { Transaction } from 'dexie'
import { reconcileStages } from '@/entities/clients/reconcileStages'
import type { Client } from '@/types/Client'
import type { Order } from '@/types/Order'
export async function upgradeClientStages(tx: Transaction) {
  const table = tx.table<Client, string>('clients')
  const clients = await table.toArray(),
    orders = await tx.table<Order, string>('orders').toArray()
  const updates = reconcileStages(clients, orders).filter((c, i) => c !== clients[i])
  if (updates.length) await table.bulkPut(updates)
}
