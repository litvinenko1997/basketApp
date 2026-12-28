import { orderMilestones } from '@/entities/orders/orderMilestones'
import { balance } from '@/entities/orders/balance'
import { posted } from '@/entities/orders/posted'
import { documentMeta } from '@/features/pdf/documentMeta'
import type { Order } from '@/types/Order'
import type { ReturnRecord } from '@/types/ReturnRecord'
import { money } from '@/shared/lib/money'
import { shortDate } from '@/shared/lib/shortDate'
import { paymentLabel } from '@/entities/orders/paymentLabel'
import { dueDate } from '@/entities/orders/dueDate'
import { shipmentDay } from '@/entities/orders/shipmentDay'
export async function createDocument(entry: Order | ReturnRecord) {
  const { buildInvoicePdf } = await import('./buildInvoicePdf')
  const doc = documentMeta(entry)
  doc.pdf = await buildInvoicePdf({
    ...entry,
    date: 'status' in entry ? (shipmentDay(entry) ?? entry.date) : entry.date,
    title: ('status' in entry ? 'Накладная № ' : 'Акт возврата № ') + entry.number,
    rows: entry.lines,
    payable: 'status' in entry && posted(entry) ? Math.max(0, balance(entry)) : undefined,
    comment: [
      entry.comment,
      'status' in entry
        ? orderMilestones(entry)
            .dates.filter(([, v]) => v !== '—')
            .map(([k, v]) => (v === 'Зачёт' ? 'Оплата зачётом' : k + ' ' + v))
            .join(' · ')
        : '',
      ...('status' in entry
        ? (entry.transfers ?? []).map(
            (t) =>
              (t.amount > 0 ? 'Зачёт по возврату из накладной № ' : 'Зачтено в накладной № ') +
              t.number +
              ' на сумму ' +
              money(Math.abs(t.amount)),
          )
        : []),
      'status' in entry && entry.refunded
        ? 'Денежный возврат: ' +
          money(entry.refunded) +
          '. С учётом возврата: ' +
          money(entry.total - entry.refunded)
        : '',
      'status' in entry
        ? entry.adjustment
          ? 'Скидка по акту возврата: −' + money(entry.adjustment)
          : ''
        : entry.resolution === 'Скидка'
          ? 'Скидка на накладную: ' + money(entry.credit ?? 0)
          : entry.resolution === 'Обмен'
            ? 'Выдано взамен: ' +
              entry.replacements
                ?.map((l) => l.name + ' (' + l.sku + ') × ' + l.qty + ' ' + l.unit)
                .join(', ')
            : 'Возврат денег',
    ]
      .filter(Boolean)
      .join('\n'),
    payment:
      'status' in entry
        ? [
            entry.status,
            'Получено ' + money(entry.paid),
            posted(entry)
              ? (balance(entry) < 0 ? 'К зачёту ' : 'К оплате ') + money(Math.abs(balance(entry)))
              : '',
            entry.days ? 'Срок оплаты до ' + shortDate(dueDate(entry)) : paymentLabel(entry),
          ].join('   /   ')
        : 'Причина: ' + entry.reason,
  })
  return doc
}
