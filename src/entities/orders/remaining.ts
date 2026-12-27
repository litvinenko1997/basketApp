import type { ReturnRecord } from '@/types/ReturnRecord'
import type { Line } from '@/types/Line'
import { sum } from '@/shared/lib/sum'
export function remaining(orderId: string, line: Line, returns: ReturnRecord[]) {
  const previous = returns.flatMap((r) =>
    r.lines.filter((l) => l.sourceId === orderId && l.productId === line.productId),
  )
  return {
    qty: line.qty - sum(previous.map((l) => l.qty)),
    amount: Math.round((line.lineTotal - sum(previous.map((l) => l.lineTotal))) * 100) / 100,
  }
}
