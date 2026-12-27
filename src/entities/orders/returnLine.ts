import { remaining } from '@/entities/orders/remaining'
import type { ReturnRecord } from '@/types/ReturnRecord'
import type { Line } from '@/types/Line'
import { round } from '@/shared/lib/round'
export function returnLine(orderId: string, line: Line, qty: number, returns: ReturnRecord[]): Line {
  const left = remaining(orderId, line, returns)
  if (!Number.isInteger(qty) || qty < 1 || qty > left.qty)
    throw Error('Превышено доступное количество для ' + line.name)
  return {
    ...line,
    sourceId: orderId,
    qty,
    lineTotal:
      qty === left.qty ? left.amount : Math.min(left.amount, round((line.lineTotal * qty) / line.qty)),
  }
}
