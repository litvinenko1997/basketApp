import type { Order } from '@/types/Order'
import { day } from '@/shared/lib/day'
export function recordPayment(previous: Order | undefined, paid: number) {
  const log = previous?.paymentChanges ?? []
  if (!previous || previous.paid === paid) return log
  const at = new Date()
  return [...log, { at: at.toISOString(), date: day(0, at), before: previous.paid, after: paid }]
}
