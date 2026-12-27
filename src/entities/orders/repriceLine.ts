import type { Line } from '@/types/Line'
import { round } from '@/shared/lib/round'
export function repriceLine(line: Line, qty: number, discount: number): Line {
  return { ...line, qty, discount, lineTotal: round((line.priceAtOrder * qty * (100 - discount)) / 100) }
}
