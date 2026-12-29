import type { Order } from '@/types/Order'
import type { Party } from '@/types/Party'
import type { Settings } from '@/types/Settings'
import type { ReturnRecord } from '@/types/ReturnRecord'
export type PdfInput = {
  title: string
  number: string
  date: string
  seller: Settings
  buyer: Party
  total: number
  acts?: ReadonlyMap<string, string[]>
} & (
  | { kind: 'order'; order: Order; relatedReturns?: ReturnRecord[] }
  | { kind: 'summary'; orders: Order[]; period: string; relatedReturns?: ReturnRecord[] }
  | { kind: 'return'; record: ReturnRecord; sources: Order[] }
)
