import type { Order } from '@/types/Order'
import { shipmentDay } from '@/entities/orders/shipmentDay'
import { day } from '@/shared/lib/day'
import { shortDate } from '@/shared/lib/shortDate'
export function orderMilestones(o: Order) {
  const delivered = shipmentDay(o)
  const last = o.paymentChanges?.findLast((p) => p.after > p.before)
  const created = o.createdOn ?? day(0, new Date(o.created))
  return {
    created,
    delivered,
    last: last?.date ?? '',
    dates: [
      ['Создана', /^\d{4}-/.test(created) ? shortDate(created) : 'Дата неизвестна'],
      ['Плановая дата', shortDate(o.date)],
      ['Отгружено', delivered ? shortDate(delivered) : '—'],
      [
        'Последняя оплата',
        last
          ? shortDate(last.date)
          : o.paid
            ? 'Дата неизвестна'
            : o.transfers?.some((t) => t.amount > 0)
              ? 'Зачёт'
              : '—',
      ],
    ],
  }
}
