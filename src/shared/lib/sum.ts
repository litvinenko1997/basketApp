import { round } from '@/shared/lib/round'
export function sum(items: readonly number[]) {
  return round(items.reduce((a, b) => a + b, 0))
}
