import type { Period } from '@/types/Period'
export function within(date: string, range: Period) {
  return date >= range.from && date <= range.to
}
