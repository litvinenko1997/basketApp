import type { PaymentTerm } from './PaymentTerm'
import type { Line } from '@/types/Line'
export interface Cart {
  clientId: string
  lines: Line[]
  date: string
  term?: PaymentTerm
  days: number
  discount: number
  comment: string
}
