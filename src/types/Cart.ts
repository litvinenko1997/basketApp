import type { Line } from '@/types/Line'
export interface Cart {
  clientId: string
  lines: Line[]
  date: string
  days: number
  discount: number
  comment: string
}
