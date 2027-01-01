import { deliverySchedules, type DeliverySchedule } from './deliverySchedules'
export function scheduleForDays(days: readonly number[]): DeliverySchedule {
  const sorted = [...days].sort((a, b) => a - b).join(',')
  for (const key of ['weekdays', 'sixDays', 'everyDay'] as const)
    if (sorted === deliverySchedules[key].join(',')) return key
  return 'custom'
}
