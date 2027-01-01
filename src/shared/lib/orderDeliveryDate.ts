import { DEFAULT_DELIVERY_DAYS, nextDeliveryDay } from './deliverySchedule'

export function orderDeliveryDate(
  now = new Date(),
  deliveryDays: readonly number[] = DEFAULT_DELIVERY_DAYS,
) {
  const local = new Date(now.getTime()+3*3600000)
  local.setUTCDate(local.getUTCDate()+(local.getUTCHours()<18?1:2))
  return nextDeliveryDay(local.toISOString().slice(0, 10), deliveryDays)
}
