import type { DeliverySchedule } from './deliverySchedules'
export function isDeliverySchedule(value: string): value is DeliverySchedule {
  return value === 'weekdays' || value === 'sixDays' || value === 'everyDay' || value === 'custom'
}
