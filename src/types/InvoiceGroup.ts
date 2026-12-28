import type { Line } from '@/types/Line'
export interface InvoiceGroup {
  caption?: string
  note?: string
  lines: Line[]
}
