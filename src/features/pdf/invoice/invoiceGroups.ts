import type { PdfInput } from '@/types/PdfInput'
import type { InvoiceGroup } from '@/types/InvoiceGroup'
import { shipmentDay } from '@/entities/orders/shipmentDay'
import { shortDate } from '@/shared/lib/shortDate'
import { pdfMoney } from './pdfMoney'
import { balance } from '@/entities/orders/balance'
export function invoiceGroups(input: PdfInput): InvoiceGroup[] {
  if (input.kind === 'order') {
    const groups: InvoiceGroup[] = [{ lines: input.order.lines }]
    for (const record of input.relatedReturns ?? []) {
      if (!input.order.includedReturnIds?.includes(record.id)) continue
      groups.push({
        caption: 'Возврат по акту № ' + record.number + ' · ' + (record.resolution ?? 'Возврат денег'),
        lines: record.lines.map((line) => ({ ...line, lineTotal: -line.lineTotal })),
      })
    }
    return groups
  }
  if (input.kind === 'return') {
    const groups = [...new Set(input.record.lines.map((l) => l.sourceId))]
    return groups.map((id) => {
      const order = input.sources.find((o) => o.id === id)
      return {
        caption: order
          ? 'Накладная № ' + order.number + ' от ' + shortDate(shipmentDay(order) ?? order.date)
          : undefined,
        lines: input.record.lines.filter((l) => l.sourceId === id),
      }
    })
  }
  return input.orders.map((o) => ({
    caption: '№ ' + o.number + ' от ' + shortDate(shipmentDay(o) ?? o.date),
    note:
      'По накладной  ' +
      pdfMoney(o.total) +
      '     ' +
      (balance(o) < 0 ? 'К зачёту  ' : 'К оплате  ') +
      pdfMoney(Math.abs(balance(o))),
    lines: o.lines,
  }))
}
