import type { Line } from '@/types/Line'

export function returnQuantitySummary(lines: Pick<Line, 'qty' | 'unit'>[]) {
  const totals = new Map<string, number>()
  for (const line of lines) totals.set(line.unit, (totals.get(line.unit) ?? 0) + line.qty)
  return [...totals].map(([unit, quantity]) => quantity + ' ' + unit).join(', ')
}
