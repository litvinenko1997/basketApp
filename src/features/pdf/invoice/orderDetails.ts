import type { Order } from '@/types/Order'
import { orderNotes } from './orderNotes'
import { pdfMoney } from './pdfMoney'
export function orderDetails(orders: Order[], summary: boolean, acts?: ReadonlyMap<string, string[]>) {
  const payments: string[] = [],
    transfers: string[] = [],
    returns: string[] = [],
    comments: string[] = []
  for (const o of orders) {
    const prefix = summary ? '№ ' + o.number + '    ·    ' : ''
    const notes = orderNotes(o)
    payments.push(...notes.paid.map((t) => prefix + t))
    transfers.push(...notes.transfers.map((t) => prefix + t))
    const refs = acts?.get(o.id)
    if (refs) returns.push(...refs.map((text) => prefix + text))
    else if (summary) {
      if (o.adjustment) returns.push(prefix + 'Скидка по акту    ' + pdfMoney(o.adjustment))
      if (o.refunded) returns.push(prefix + 'Возврат денег    ' + pdfMoney(o.refunded))
    }
    if (o.comment.trim()) comments.push(prefix + o.comment.trim())
  }
  return [
    ['Платежи', payments.join('\n')],
    ['Зачёты', transfers.join('\n')],
    ['Возвраты', returns.join('\n')],
    ['Комментарий', comments.join('\n')],
  ]
}
