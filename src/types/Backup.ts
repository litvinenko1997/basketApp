import { Workspace } from '@/types/Workspace'
import { z } from 'zod'
import { Client } from '@/types/Client'
import { Product } from '@/types/Product'
import { Settings } from '@/types/Settings'
import { Order } from '@/types/Order'
import { ReturnRecord } from '@/types/ReturnRecord'
import { Invoice } from '@/types/Invoice'
import { SyncLog } from '@/types/SyncLog'
import { GitSettings } from '@/types/GitSettings'
export const Backup = z
  .object({
    format: z.literal('basket'),
    version: z.literal(1),
    exportedAt: z.iso.datetime(),
    settings: Settings,
    workspace: Workspace.optional(),
    github: GitSettings,
    clients: z.array(Client),
    products: z.array(Product),
    orders: z.array(Order),
    returns: z.array(ReturnRecord),
    invoices: z.array(Invoice),
    syncLogs: z.array(SyncLog),
  })
  .strict()
export type Backup = z.infer<typeof Backup>
