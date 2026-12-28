import type { Order } from '@/types/Order'
import { pdfMoney } from './pdfMoney'
import { shortDate } from '@/shared/lib/shortDate'
import { sum } from '@/shared/lib/sum'
export function orderNotes(o: Order) {
  const movements = o.paymentChanges ?? []
  const earlier = movements[0]?.before ?? o.paid
  const paid = movements.map(
    (p) =>
      shortDate(p.date) +
      '    ' +
      (p.after < p.before ? 'корректировка ' : '') +
      pdfMoney(sum([p.after, -p.before])),
  )
  if (earlier) paid.unshift('Ранее получено без даты    ' + pdfMoney(earlier))
  const transfers = (o.transfers ?? []).map(
    (t) =>
      (t.amount > 0 ? 'Из накладной № ' : 'На накладную № ') +
      t.number +
      '    ' +
      pdfMoney(Math.abs(t.amount)),
  )
  return { paid, transfers }
}
