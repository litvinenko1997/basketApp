import type { ReturnRecord } from '@/types/ReturnRecord'
import { sum } from '@/shared/lib/sum'
export function netRevenue(gross: number, returns: ReturnRecord[]) {
  const cash = sum(
    returns.filter((r) => !r.resolution || r.resolution === 'Возврат денег').map((r) => r.total),
  )
  return { cash, revenue: sum([gross, -cash]) }
}
