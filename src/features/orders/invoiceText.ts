import type { Order } from '@/types/Order'
import { paymentLabel } from '@/entities/orders/paymentLabel'
import { dueDate } from '@/entities/orders/dueDate'
import { balance } from '@/entities/orders/balance'
import { shipmentDay } from '@/entities/orders/shipmentDay'
import { shortDate } from '@/shared/lib/shortDate'
import { money } from '@/shared/lib/money'
import { transferred } from '@/entities/orders/transferred'
import { orderMilestones } from '@/entities/orders/orderMilestones'
export function invoiceText(o: Order, receipt = false) {
  const shipped = shipmentDay(o),
    due = balance(o),
    last = orderMilestones(o).last
  const number = 'Накладная № ' + o.number + (shipped ? ' от ' : ' на ') + shortDate(shipped ?? o.date)
  if (receipt && due <= 0)
    return (
      number +
      ' на сумму ' +
      money(o.total) +
      (o.paid ? ' оплачена. Получено ' + money(o.paid) : ' закрыта') +
      (o.refunded ? ' · возврат ' + money(o.refunded) : '') +
      (transferred(o) > 0 ? ' · зачёт ' + money(transferred(o)) : '') +
      (last ? ' · ' + shortDate(last) : '') +
      '. Спасибо!'
    )
  return [
    o.seller.company,
    number,
    shipped ? 'Ваш заказ отгружен' : 'Ваш заказ к отгрузке',
    ...o.lines.map((l) => l.name + ' × ' + l.qty + ' ' + l.unit + ' — ' + money(l.lineTotal)),
    o.adjustment ? 'Скидка по акту ' + money(o.adjustment) : '',
    'Итого ' + money(o.total),
    o.refunded ? 'Возврат ' + money(o.refunded) : '',
    transferred(o) > 0 ? 'Зачёт ' + money(transferred(o)) : '',
    due <= 0
      ? o.paid
        ? 'Оплачено ' + money(o.paid)
        : 'Расчёт закрыт'
      : (o.paid ? 'Частичная оплата ' + money(o.paid) : 'Без оплаты') + ' · ' + paymentLabel(o),
    due > 0
      ? (shipped ? 'Долг ' : 'К оплате ') + money(due) + (o.days ? ' до ' + shortDate(dueDate(o)) : '')
      : due < 0
        ? 'К зачёту ' + money(-due)
        : '',
  ]
    .filter(Boolean)
    .join('\n')
}
