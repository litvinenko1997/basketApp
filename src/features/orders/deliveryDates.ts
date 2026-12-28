import { shiftDate } from '@/shared/lib/shiftDate'
export function deliveryDates(from: string, to: string, step: number, excludeWeekend: boolean) {
  if (!from || !to || to < from || step < 1 || !Number.isInteger(step)) return []
  const result = [from]
  const span = Math.round((Date.parse(to) - Date.parse(from)) / 86400000)
  for (let i = step; i <= span && result.length < 367; i += step) {
    const next = shiftDate(from, i)
    if (excludeWeekend && [0, 6].includes(new Date(next + 'T12:00:00').getDay())) continue
    result.push(next)
  }
  return result
}
