import type { Period } from '@/types/Period'
import { shiftDate } from '@/shared/lib/shiftDate'
export function previousPeriod(p: Period): Period {
  const length = Math.round((Date.parse(p.to) - Date.parse(p.from)) / 86400000) + 1
  return { mode: p.mode, from: shiftDate(p.from, -length), to: shiftDate(p.from, -1) }
}
