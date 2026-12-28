import type { Order } from '@/types/Order'
export interface RevenueEntry {
  date: string
  order: Order
  amount: number
  reason: string
}
