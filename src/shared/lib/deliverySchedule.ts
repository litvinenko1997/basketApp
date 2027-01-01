import { shiftDate } from './shiftDate'
import { DEFAULT_DELIVERY_DAYS } from './deliveryDays'
import { isDeliveryDay } from './isDeliveryDay'
export { DEFAULT_DELIVERY_DAYS, isDeliveryDay }
export function nextDeliveryDay(date: string, deliveryDays: readonly number[] = DEFAULT_DELIVERY_DAYS) {
  if (!deliveryDays.length) throw Error('Выберите хотя бы один день доставки')
  let next = date
  for (let offset = 0; offset < 7; offset++) {
    if (isDeliveryDay(next, deliveryDays)) return next
    next = shiftDate(next, 1)
  }
  throw Error('Не удалось определить ближайший день доставки')
}
