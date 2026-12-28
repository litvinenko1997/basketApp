import type { PdfInput } from '@/types/PdfInput'
import { shortDate } from '@/shared/lib/shortDate'
import { dueDate } from '@/entities/orders/dueDate'
import { orderMilestones } from '@/entities/orders/orderMilestones'
import { shipmentDay } from '@/entities/orders/shipmentDay'
import { paymentLabel } from '@/entities/orders/paymentLabel'
export function invoiceTerms(input: PdfInput) {
  if (input.kind === 'return')
    return [
      ['Решение', input.record.resolution ?? 'Возврат денег'],
      ['Дата акта', shortDate(input.date)],
    ]
  if (input.kind === 'summary')
    return [
      ['Период', input.period],
      ['Отгрузок', String(input.orders.length)],
      ['Составлена', shortDate(input.date)],
    ]
  const o = input.order,
    { dates } = orderMilestones(o)
  return [
    ['Условия', paymentLabel(o)],
    ...(o.days ? [[shipmentDay(o) ? 'Срок оплаты' : 'Срок по плану', shortDate(dueDate(o))]] : []),
    ...dates.filter(([, v]) => v !== '—' && v !== 'Зачёт'),
  ]
}
