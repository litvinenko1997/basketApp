import type { Status } from '@/types/Status'
import { day } from '@/shared/lib/day'

export function clientOrderDisplayStatus(
  status: Status,
  deliveryDate: string,
  today = day(),
) {
  if (status === 'Черновик') return 'Ожидает подтверждения'
  if (status === 'Подтверждён')
    return deliveryDate === today ? 'Доставляется' : 'Подтверждена'
  if (status === 'Отменён') return 'Отменена'
  return status
}
