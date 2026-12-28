import type { Client } from '@/types/Client'
import type { Product } from '@/types/Product'
import type { Invoice } from '@/types/Invoice'
import type { Order } from '@/types/Order'
import type { ReturnRecord } from '@/types/ReturnRecord'
import type { Settings } from '@/types/Settings'
import type { Workspace } from '@/types/Workspace'
import type { RestorePoint } from '@/types/RestorePoint'
import type { Device } from '@/types/Device'
import type { SyncLog } from '@/types/SyncLog'
import type { SavedClientFilters } from '@/types/SavedClientFilters'
import type { Table } from 'dexie'
export interface Database {
  clients: Table<Client, string>
  products: Table<Product, string>
  invoices: Table<Invoice, string>
  orders: Table<Order, string>
  returns: Table<ReturnRecord, string>
  settings: Table<Settings | Device | Workspace | RestorePoint, string>
  syncLogs: Table<SyncLog, string>
  clientFilters: Table<SavedClientFilters, string>
}
