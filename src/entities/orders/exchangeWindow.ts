import { shiftDate } from '../../shared/lib/shiftDate'

export const DEFAULT_EXCHANGE_WINDOW_DAYS = 5

export function exchangeWindowOpen(
  shippedDate: string,
  today: string,
  days = DEFAULT_EXCHANGE_WINDOW_DAYS,
) {
  return days > 0 && today <= shiftDate(shippedDate, days)
}
