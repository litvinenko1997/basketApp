import { shiftDate } from './shiftDate'

export const DEFAULT_DELIVERY_DAYS = [1, 2, 3, 4, 5, 6] as const

export function isDeliveryDay(date: string, deliveryDays: readonly number[] = DEFAULT_DELIVERY_DAYS) {
  return deliveryDays.includes(new Date(date + 'T12:00:00').getDay())
}

export function nextDeliveryDay(date: string, deliveryDays: readonly number[] = DEFAULT_DELIVERY_DAYS) {
  if (!deliveryDays.length) throw Error('Выберите хотя бы один день доставки')
  let next = date
  for (let offset = 0; offset < 7; offset++) {
    if (isDeliveryDay(next, deliveryDays)) return next
    next = shiftDate(next, 1)
  }
  throw Error('Не удалось определить ближайший день доставки')
}
