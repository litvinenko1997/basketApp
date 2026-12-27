import { day } from '@/shared/lib/day'
export function shiftDate(date: string, n: number) {
  return day(n, new Date(date + 'T12:00:00'))
}
