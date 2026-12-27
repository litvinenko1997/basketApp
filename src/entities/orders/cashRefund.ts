import type { ReturnRecord } from '@/types/ReturnRecord'
import { sum } from '@/shared/lib/sum'
export function cashRefund(orderId: string, returns: ReturnRecord[]) {
  return sum(
    returns
      .filter((r) => !r.resolution || r.resolution === 'Возврат денег')
      .flatMap((r) => r.lines.filter((l) => l.sourceId === orderId).map((l) => l.lineTotal)),
  )
}
