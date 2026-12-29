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
db.version(5).stores({
  clients: 'id,name,kind,district',
  products: 'id,sku,category',
  orders: 'id,date,clientId,status,[clientId+date]',
  returns: 'id,date,clientId,orderId',
  invoices: 'id,clientId,date,kind',
  settings: 'id',
  syncLogs: 'id,time',
  clientFilters: 'id',
}).upgrade(upgradeReturnSettlements)
