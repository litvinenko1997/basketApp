import type { InvoiceCanvas } from '@/types/InvoiceCanvas'
import type { InvoiceTotals } from '@/types/InvoiceTotals'
import { palette } from './palette'
import { rule } from './rule'
import { putText } from './putText'
import { pdfMoney } from './pdfMoney'
export function drawAmountBox({ doc, y }: InvoiceCanvas, totals: InvoiceTotals) {
  const { items, result } = totals
  const h = items.length * 6 + 1
  const paid = result.amount === 0
  for (const [index, row] of items.entries()) {
    const at = y + index * 6
    if (row.strong && index > 0) rule(doc, at - 0.06, 110, 196)
    putText(
      doc,
      row.label,
      111,
      at + 3.95,
      9.1,
      row.strong ? palette.ink : palette.slate,
      !!row.strong,
      'left',
      44,
    )
    putText(doc, pdfMoney(row.amount), 193, at + 3.95, 9.4, palette.ink, !!row.strong, 'right', 37)
  }
  doc.setFillColor(paid ? palette.mint : palette.soft).roundedRect(108, y + h, 88, 14, 2, 2, 'F')
  putText(
    doc,
    result.label,
    112,
    y + h + 8.45,
    10.1,
    paid ? palette.green : palette.purple,
    true,
    'left',
    34,
  )
  putText(
    doc,
    pdfMoney(result.amount),
    192.8,
    y + h + 8.8,
    13.3,
    paid ? palette.green : palette.purple,
    true,
    'right',
    45,
  )
}
