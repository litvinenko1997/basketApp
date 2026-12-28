import type { Client } from '@/types/Client'
export interface ClientBatch {
  clients: Client[]
  errors: { row: number; reason: string }[]
  duplicates: number
  warnings: number[]
}
