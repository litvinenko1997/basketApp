import type { PdfInput } from '@/types/PdfInput'
import type { InvoiceGroup } from '@/types/InvoiceGroup'
import { unitsLabel } from './unitsLabel'
import { amountInWords } from './amountInWords'
import { orderDetails } from './orderDetails'
export function invoiceNotes(input: PdfInput, groups: InvoiceGroup[]) {
  const notes = [
    ['Количество', unitsLabel(groups)],
    [input.kind === 'return' ? 'Сумма по акту' : 'Сумма прописью', amountInWords(input.total)],
  ]
  if (input.kind === 'return') {
    const r = input.record
    notes.push(['Причина', r.reason])
    if (r.resolution === 'Обмен')
      notes.push([
        'Выдано взамен',
        (r.replacements ?? [])
          .map((l) => l.name + '   ·   ' + l.sku + '   ·   ' + l.qty + ' ' + l.unit)
          .join('\n'),
      ])
    notes.push(['Комментарий', r.comment])
  } else {
    notes.push(
      ...orderDetails(
        input.kind === 'summary' ? input.orders : [input.order],
        input.kind === 'summary',
        input.acts,
      ),
      ['Реквизиты', input.seller.details],
    )
  }
  return notes.filter(([, text]) => text.trim())
}
