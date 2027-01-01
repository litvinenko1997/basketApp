import { DEFAULT_DELIVERY_DAYS } from './deliveryDays'
export function isDeliveryDay(date: string, deliveryDays: readonly number[] = DEFAULT_DELIVERY_DAYS) {
  return deliveryDays.includes(new Date(date + 'T12:00:00').getDay())
}
