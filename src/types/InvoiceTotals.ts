import type { InvoiceAmount } from '@/types/InvoiceAmount'
export interface InvoiceTotals {
  items: InvoiceAmount[]
  result: InvoiceAmount
}
