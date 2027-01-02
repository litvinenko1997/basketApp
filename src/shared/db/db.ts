import { upgradeClientStages } from './upgradeClientStages'
import { upgradeReturnSettlements } from './upgradeReturnSettlements'
import { Dexie } from 'dexie'
import type { Database } from '@/types/Database'
export const db = new Dexie('basket-sales-v1') as Dexie & Database
db.version(1).stores({
  clients: 'id,name,kind,district',
  products: 'id,&sku,category',
  orders: 'id,date,clientId,status,[clientId+date]',
  returns: 'id,date,clientId,orderId',
  invoices: 'id,clientId,date,kind',
  settings: 'id',
  syncLogs: 'id,time',
})
db.version(2).upgrade(upgradeClientStages)
db.version(3).stores({
  clients: 'id,name,kind,district',
  products: 'id,&sku,category',
  orders: 'id,date,clientId,status,[clientId+date]',
  returns: 'id,date,clientId,orderId',
  invoices: 'id,clientId,date,kind',
  settings: 'id',
  syncLogs: 'id,time',
  clientFilters: 'id',
})
db.version(4).stores({
  clients: 'id,name,kind,district',
  products: 'id,sku,category',
  orders: 'id,date,clientId,status,[clientId+date]',
  returns: 'id,date,clientId,orderId',
  invoices: 'id,clientId,date,kind',
  settings: 'id',
  syncLogs: 'id,time',
  clientFilters: 'id',
})
db.version(5)
  .stores({
    clients: 'id,name,kind,district',
    products: 'id,sku,category',
    orders: 'id,date,clientId,status,[clientId+date]',
    returns: 'id,date,clientId,orderId',
    invoices: 'id,clientId,date,kind',
    settings: 'id',
    syncLogs: 'id,time',
    clientFilters: 'id',
  })
  .upgrade(upgradeReturnSettlements)
import { journal } from './journal'
export const actors = new WeakMap<object, string>()
db.version(6).stores({
  discussions: 'id,clientId,orderId',
  journal: 'id,time,subject',
  trash: 'id,time',
})
for (const [name, label] of Object.entries({
  clients: 'Клиент',
  orders: 'Заявка',
  products: 'Товар',
  returns: 'Возврат',
})) {
  const table = db.table<Record<string, unknown>, string>(name)
  table.hook('creating', (_id, item, tx) => {
    const entry = journal(label, item)
    entry.title = (actors.get(tx) ?? 'Администратор') + ' · ' + entry.title
    tx.on('complete', () => {
      void db.journal.put(entry).catch(() => undefined)
    })
  })
  table.hook('updating', (changes, _id, item, tx) => {
    const entry = journal(label, item, changes as Record<string, unknown>)
    entry.title = (actors.get(tx) ?? 'Администратор') + ' · ' + entry.title
    tx.on('complete', () => {
      void db.journal.put(entry).catch(() => undefined)
    })
  })
  table.hook('deleting', (_id, item, tx) => {
    if (!item) return
    const entry = journal(label, item, null)
    entry.title = (actors.get(tx) ?? 'Администратор') + ' · ' + entry.title
    tx.on('complete', () => {
      void db.journal.put(entry).catch(() => undefined)
    })
  })
}
db.on('ready', async () => {
  await db.trash
    .where('time')
    .belowOrEqual(Date.now() - 30 * 86400000)
    .delete()
})
