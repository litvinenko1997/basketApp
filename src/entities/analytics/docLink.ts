import type { Order } from '@/types/Order'
import type { ReturnRecord } from '@/types/ReturnRecord'
import type { ReportLink } from '@/types/ReportLink'
import { money } from '@/shared/lib/money'
import { shortDate } from '@/shared/lib/shortDate'
import { shipmentDay } from '@/entities/orders/shipmentDay'
export function docLink(doc: Order | ReturnRecord, value = money(doc.total), kind?: string): ReportLink {
  const order = 'paid' in doc
  const date = order ? (shipmentDay(doc) ?? doc.date) : doc.date
  return {
    label:
      (kind ?? (order ? 'Заявка' : 'Акт')) +
      ' № ' +
      doc.number +
      ' · ' +
      shortDate(date) +
      ' · ' +
      doc.buyer.name,
    href: (order ? '#/orders/' : '#/returns/') + doc.id,
    value,
  }
}
