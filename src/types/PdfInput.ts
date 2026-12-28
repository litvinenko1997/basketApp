import type { Line } from '@/types/Line'
import type { Party } from '@/types/Party'
import type { Settings } from '@/types/Settings'
export interface PdfInput {
  title: string
  date: string
  buyer: Party
  seller: Settings
  rows: Line[]
  comment: string
  payable?: number
  total: number
  payment: string
}
