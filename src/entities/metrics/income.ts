import { round } from '@/shared/lib/round'
export function income(revenue: number, rate = 0) {
  return round((revenue * rate) / 100)
}
